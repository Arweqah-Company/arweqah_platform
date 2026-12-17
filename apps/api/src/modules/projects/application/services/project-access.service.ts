import { Injectable } from '@nestjs/common';
import type { ProjectAccessDto } from '@arweqah-platform/shared';
import { ProjectRolesService } from '../../../project-roles/application/services/project-roles.service';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectKeyMissingError } from '../../domain/errors/project.errors';

/** What a person may do inside one project: the keys of their team role there. Beyond reading, the project's team roles decide (decision: team role only, no exception for a manager or an administrator who is not on the team). */
@Injectable()
export class ProjectAccessService {
  constructor(private readonly members: ProjectMemberRepository, private readonly roles: ProjectRolesService, private readonly projects: ProjectRepository) {}

  async of(userId: string, projectId: string): Promise<ProjectAccessDto> {
    const member = await this.members.findByUser(projectId, userId);
    if (!member) return { member: false, roleName: null, keys: [] };
    const role = (await this.roles.list()).find((r) => r.id === member.roleId);
    return { member: true, roleName: role?.name ?? null, keys: role?.keys ?? [] };
  }

  /** The keys the person's team roles hold across every project they are on (the manual shows the tabs they may use). */
  async keysOf(userId: string): Promise<string[]> {
    const mine = new Set(await this.members.roleIdsOf(userId));
    if (!mine.size) return [];
    return [...new Set((await this.roles.list()).filter((r) => mine.has(r.id)).flatMap((r) => r.keys))].sort();
  }

  async assertKey(userId: string, projectId: string, key: string): Promise<void> {
    if (!(await this.of(userId, projectId)).keys.includes(key)) throw new ProjectKeyMissingError();
  }

  /** The project must exist (404) and the caller's team role must hold the key (403): the first thing every route inside a project does. */
  async guard(projectId: string, actorId: string, key: string): Promise<void> {
    if (!(await this.projects.find(projectId))) throw new NotFoundError('Project', projectId);
    await this.assertKey(actorId, projectId, key);
  }
}
