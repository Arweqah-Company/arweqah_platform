import type { StakeholderAccess } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { AccessChange, StakeholderView, StakeholderWrite } from '../types/project-stakeholder.types';

/** A deleted row of a project's tab, for the «Deleted items» list. */
export interface DeletedRow {
  id: string;
  name: string;
  email?: string;
  deletedBy: string | null;
  deletedAt: Date;
}

export abstract class ProjectStakeholderRepository {
  /** The filters the API applies: a text over name, e-mail and phone, and the access state. */
  abstract list(projectId: string, filter: { q?: string; access?: StakeholderAccess }): Promise<StakeholderView[]>;
  abstract find(projectId: string, id: string): Promise<StakeholderView | null>;
  /** True when a live stakeholder of the project has this e-mail (ignoring case). */
  abstract emailTaken(projectId: string, email: string, exceptId?: string): Promise<boolean>;
  abstract insert(projectId: string, data: StakeholderWrite, tx: TransactionContext): Promise<string>;
  abstract update(id: string, data: StakeholderWrite, tx: TransactionContext): Promise<void>;
  abstract softDelete(id: string, actorId: string, tx: TransactionContext): Promise<void>;
  abstract deleted(projectId: string): Promise<DeletedRow[]>;
  abstract findDeleted(projectId: string, id: string): Promise<DeletedRow | null>;
  abstract restore(id: string, tx: TransactionContext): Promise<void>;
  abstract setAccess(change: AccessChange, tx: TransactionContext): Promise<void>;
}
