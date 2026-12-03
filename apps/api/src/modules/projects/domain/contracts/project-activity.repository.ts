import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ProjectActivityEntry, ProjectActivityView } from '../types/project-team.types';

export abstract class ProjectActivityRepository {
  abstract add(entry: ProjectActivityEntry, tx?: TransactionContext): Promise<void>;
  /** Newest first. */
  abstract list(projectId: string): Promise<ProjectActivityView[]>;
}
