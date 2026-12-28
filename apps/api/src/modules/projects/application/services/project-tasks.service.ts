import { Injectable } from '@nestjs/common';
import { projectKeyOf, type LinkedTasksDto, type PersonRefDto, type ProjectItemOptionDto, type ProjectItemRef, type ProjectTaskInput } from '@arweqah-platform/shared';
import { NotFoundError } from '../../../../common/domain/domain-error';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { LinkedTasksService } from '../../../tasks/application/services/linked-tasks.service';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectTaskItemRepository, type ProjectTaskItem } from '../../domain/contracts/project-task-item.repository';
import { ProjectMemberPersonUnknownError } from '../../domain/errors/project.errors';
import { ProjectAccessService } from './project-access.service';

const KEY = { view: projectKeyOf('tasks', 'view'), create: projectKeyOf('tasks', 'create') };

/**
 * The tasks of a project (FR-299): the caller's team role decides who reads and who adds them; a task goes to a member of the team,
 * and may be linked to one item of the project whose own page the caller may see (FR-299أ).
 */
@Injectable()
export class ProjectTasksService {
  constructor(
    private readonly access: ProjectAccessService,
    private readonly members: ProjectMemberRepository,
    private readonly items: ProjectTaskItemRepository,
    private readonly people: PeopleLookupService,
    private readonly tasks: LinkedTasksService,
  ) {}

  async list(ctx: AccessContext, projectId: string, userId: string): Promise<LinkedTasksDto> {
    await this.access.guard(projectId, userId, KEY.view);
    const [result, visible] = await Promise.all([this.tasks.list(ctx, { projectId }), this.visibleItems(projectId, userId)]);
    const seen = new Set(visible.map((i) => i.id));
    return { ...result, items: result.items.map((t) => (t.item && !seen.has(t.item.id) ? { ...t, item: null } : t)) };
  }

  async assignees(projectId: string, userId: string): Promise<PersonRefDto[]> {
    await this.access.guard(projectId, userId, KEY.create);
    const team = await this.members.list(projectId);
    const names = await this.people.describe(team.map((m) => m.userId));
    return team.map((m) => ({ id: m.userId, name: names.get(m.userId)?.nameAr ?? '' }));
  }

  async itemOptions(projectId: string, userId: string): Promise<ProjectItemOptionDto[]> {
    await this.access.guard(projectId, userId, KEY.create);
    return (await this.visibleItems(projectId, userId)).map(({ kind, id, title }) => ({ kind, id, title }));
  }

  async create(ctx: AccessContext, projectId: string, userId: string, input: ProjectTaskInput): Promise<LinkedTasksDto> {
    await this.access.guard(projectId, userId, KEY.create);
    const { item = null, ...task } = input;
    if (!(await this.members.findByUser(projectId, task.assigneeUserId))) throw new ProjectMemberPersonUnknownError();
    if (item) await this.assertItem(projectId, userId, item);
    await this.tasks.create(ctx, task, { projectId, item });
    return this.list(ctx, projectId, userId);
  }

  async setItem(projectId: string, userId: string, taskId: string, item: ProjectItemRef | null): Promise<void> {
    await this.access.guard(projectId, userId, KEY.create);
    if (item) await this.assertItem(projectId, userId, item);
    await this.tasks.setProjectItem({ projectId, taskId, viewerUserId: userId }, item);
  }

  private async assertItem(projectId: string, userId: string, item: ProjectItemRef): Promise<void> {
    const found = (await this.visibleItems(projectId, userId)).some((i) => i.id === item.id && i.kind === item.kind);
    if (!found) throw new NotFoundError('ProjectItem', item.id);
  }

  private async visibleItems(projectId: string, userId: string): Promise<ProjectTaskItem[]> {
    const [{ keys }, items] = await Promise.all([this.access.of(userId, projectId), this.items.list(projectId)]);
    return items.filter((i) => keys.includes(i.viewKey));
  }
}
