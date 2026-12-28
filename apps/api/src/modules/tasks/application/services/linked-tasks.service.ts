import { Injectable } from '@nestjs/common';
import type { LinkedTaskInput, LinkedTasksDto, ProjectItemKind } from '@arweqah-platform/shared';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { TaskNotFoundError } from '../../domain/errors/task.errors';
import { TaskRepository } from '../../domain/contracts/task.repository';
import type { TaskRow } from '../../domain/types/task.types';
import { TaskAccessPolicy } from '../policies/task-access.policy';
import { TaskViewerFactory } from '../policies/task-viewer';
import { linkOf } from '../transformers/task.transformer';
import { TasksService, type TaskLink } from './tasks.service';

const CLOSED = new Set<TaskRow['status']>(['done', 'rejected']);

/**
 * The tasks of a ticket or a project, for the module that owns it (FR-298, FR-299). That module has checked who may see and add them;
 * here only the viewer's own reach over each task (open it, log time) is worked out.
 */
@Injectable()
export class LinkedTasksService {
  constructor(
    private readonly tasks: TaskRepository,
    private readonly creator: TasksService,
    private readonly access: TaskAccessPolicy,
    private readonly viewers: TaskViewerFactory,
  ) {}

  async list(ctx: AccessContext, source: { ticketId: string } | { projectId: string }): Promise<LinkedTasksDto> {
    const viewer = await this.viewers.of(ctx);
    const rows = await this.tasks.linkedTo(source, viewer.userId);
    const items = rows.map((r) => {
      const canOpen = this.access.relationsOf(viewer, r).length > 0 && r.archivedAt === null;
      return {
        id: r.id, number: `TSK-${String(r.number).padStart(6, '0')}`, title: r.title, assignee: { id: r.assigneeUserId, name: r.assigneeName }, status: r.status, priority: r.priority,
        dueDate: r.dueDate, estimateMinutes: r.estimateMinutes, loggedMinutes: r.loggedMinutes, item: linkOf(r)?.item ?? null, createdAt: r.createdAt.toISOString(), createdBy: { id: r.creatorUserId, name: r.creatorName }, canOpen, canLogTime: canOpen && this.access.abilities(viewer, r).logTime,
      };
    });
    return { items, totalMinutes: items.reduce((sum, x) => sum + x.loggedMinutes, 0), openCount: rows.filter((r) => !CLOSED.has(r.status)).length };
  }

  async create(ctx: AccessContext, input: LinkedTaskInput, link: TaskLink): Promise<void> {
    const viewer = await this.viewers.of(ctx);
    await this.creator.open(viewer, { ...input, urgent: false, needsReview: false, personal: false, recurrence: 'none', fileIds: [] }, link);
  }

  /** Only a task of that project. */
  async setProjectItem(of: { projectId: string; taskId: string; viewerUserId: string }, item: { kind: ProjectItemKind; id: string } | null): Promise<void> {
    if (!(await this.tasks.linkedTo({ projectId: of.projectId }, of.viewerUserId)).some((t) => t.id === of.taskId)) throw new TaskNotFoundError();
    await this.tasks.setProjectItem(of.taskId, item);
  }
}
