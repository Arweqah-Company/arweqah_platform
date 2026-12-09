import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ChangeEmailView, ChangeEmailWrite } from '../types/project-change-email.types';

export abstract class ProjectChangeEmailRepository {
  /** The e-mails of the change requests of one project, newest first. */
  abstract listOfProject(projectId: string): Promise<ChangeEmailView[]>;
  abstract listOfChange(changeId: string): Promise<ChangeEmailView[]>;
  abstract find(changeId: string, id: string): Promise<ChangeEmailView | null>;
  abstract insert(data: ChangeEmailWrite, tx?: TransactionContext): Promise<string>;
  /** After a retry: which addresses are still failing and how it ended. */
  abstract settle(id: string, result: { failed: string[]; status: ChangeEmailView['status']; error: string | null }): Promise<void>;
}
