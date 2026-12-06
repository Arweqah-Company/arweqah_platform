import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ChangeStatus } from '@arweqah-platform/shared';
import type { ChangePatch, ChangeView, ChangeWrite } from '../types/project-change.types';

export abstract class ProjectChangeRepository {
  /** The change requests of a project, oldest number first, each with the deliverables it touches. */
  abstract list(projectId: string): Promise<ChangeView[]>;
  abstract find(projectId: string, id: string): Promise<ChangeView | null>;
  /** Adds a request with the next number of the project (under a lock, never reused); returns its id. */
  abstract insert(projectId: string, data: ChangeWrite, deliverableIds: string[], tx: TransactionContext): Promise<string>;
  /** Changes the fields given; `deliverableIds`, when given, replaces the deliverables it touches. */
  abstract update(id: string, patch: ChangePatch, deliverableIds: string[] | null, tx: TransactionContext): Promise<void>;
  /** Changes the request only if it is still in `status` (two decisions at once: the second finds it decided); false when it was not. */
  abstract updateIfStatus(id: string, status: ChangeStatus, patch: ChangePatch, tx: TransactionContext): Promise<boolean>;
  abstract remove(id: string, tx: TransactionContext): Promise<void>;
}
