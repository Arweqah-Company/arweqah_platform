import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ProjectRoleView } from '../types/project-role.types';

export abstract class ProjectRoleRepository {
  abstract list(): Promise<ProjectRoleView[]>;
  abstract find(id: string): Promise<ProjectRoleView | null>;
  /** True when another live role has this name (the comparison ignores case and edge spaces). */
  abstract nameTaken(name: string, exceptId?: string): Promise<boolean>;
  abstract insert(name: string, isSystem: boolean, tx: TransactionContext): Promise<string>;
  abstract rename(id: string, name: string, tx: TransactionContext): Promise<void>;
  abstract softDelete(id: string, tx: TransactionContext): Promise<void>;
  abstract count(): Promise<number>;
}
