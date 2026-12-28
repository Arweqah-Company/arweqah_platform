import { projectKeyOf } from '@arweqah-platform/shared';
import { LinkedTasksPanel } from '@/features/tasks';
import { useProjectKeys } from './project-access';

/** The tasks of the project (FR-299): who may add them is the team role's key. */
export function TasksTab({ projectId }: { projectId: string }) {
  const team = useProjectKeys(projectId);
  return (
    <div data-tour="project-tasks">
      <LinkedTasksPanel base={`/projects/${projectId}`} canCreate={team.can(projectKeyOf('tasks', 'create'))} withItems />
    </div>
  );
}
