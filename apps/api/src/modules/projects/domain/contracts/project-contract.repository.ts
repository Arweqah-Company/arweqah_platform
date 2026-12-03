import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ProjectContractView, ProjectContractWrite } from '../types/project.types';

export abstract class ProjectContractRepository {
  /** The contracts of these projects, by project id (a project without a contract is absent). */
  abstract byProjects(projectIds: string[]): Promise<Map<string, ProjectContractView>>;
  /** Adds the contract of the project or updates it (one per project). */
  abstract save(projectId: string, data: ProjectContractWrite, tx: TransactionContext): Promise<void>;
}
