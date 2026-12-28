import type { ProjectItemKind } from '@arweqah-platform/shared';

export interface ProjectTaskItem {
  kind: ProjectItemKind;
  id: string;
  title: string;
  /** The team key that shows the item's own page: without it the item is neither offered nor named. */
  viewKey: string;
}

/** What inside a project a task may be linked to: plan items, targets, records and requests. */
export abstract class ProjectTaskItemRepository {
  abstract list(projectId: string): Promise<ProjectTaskItem[]>;
}
