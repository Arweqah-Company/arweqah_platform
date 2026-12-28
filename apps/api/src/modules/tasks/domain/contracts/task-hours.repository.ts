import type { PermissionScope, TaskHoursOptionsDto, TaskHoursQuery } from '@arweqah-platform/shared';
import type { TaskRow, TaskViewer } from '../types/task.types';

export interface TaskHoursFilters extends TaskHoursQuery {
  viewer: TaskViewer;
  /** How far the viewer's working-hours key reaches beyond their own tasks. */
  scope: PermissionScope | null;
}

export abstract class TaskHoursRepository {
  abstract page(filters: TaskHoursFilters): Promise<{ rows: (TaskRow & { periodMinutes: number })[]; total: number; periodMinutes: number }>;
  /** My tasks that take time, and any I have time on in the range, each with my minutes per day. */
  abstract calendar(userId: string, range: { from: string; to: string }): Promise<(TaskRow & { days: Record<string, number> })[]>;
  /** The people, units and companies found among the tasks the viewer reaches. */
  abstract options(viewer: TaskViewer, scope: PermissionScope | null): Promise<TaskHoursOptionsDto>;
}
