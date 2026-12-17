import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ProjectMemberView } from '../types/project-team.types';

export abstract class ProjectMemberRepository {
  abstract list(projectId: string): Promise<ProjectMemberView[]>;
  abstract find(projectId: string, memberId: string): Promise<ProjectMemberView | null>;
  abstract findByUser(projectId: string, userId: string): Promise<ProjectMemberView | null>;
  abstract insert(projectId: string, data: { userId: string; roleId: string; startsOn: string }, tx: TransactionContext): Promise<string>;
  abstract update(memberId: string, data: { roleId: string; startsOn: string }, tx: TransactionContext): Promise<void>;
  abstract remove(memberId: string, tx: TransactionContext): Promise<void>;
  /** How many members hold the role (across all projects). */
  /** The projects whose team the person is on. */
  abstract projectIdsOf(userId: string): Promise<string[]>;
  /** The roles the person holds across the projects they are on (each once). */
  abstract roleIdsOf(userId: string): Promise<string[]>;
  abstract countByRole(roleId: string): Promise<number>;
}
