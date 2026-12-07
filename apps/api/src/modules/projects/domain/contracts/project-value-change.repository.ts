import type { ChangeItemInput } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ChangeItemOwner, ChangeItemView, ItemValueView, ValueChangeRow, ValueChangeWrite } from '../types/project-value-change.types';

export abstract class ProjectValueChangeRepository {
  /** The items of the given requests, in order. */
  abstract itemsOf(changeIds: string[]): Promise<ChangeItemView[]>;
  /** One item with its request's project, number and status; null when it does not exist. */
  abstract findItem(itemId: string): Promise<ChangeItemOwner | null>;
  /** Makes the items of a request exactly the list given (a draft is edited as a whole). */
  abstract replaceItems(changeId: string, items: ChangeItemInput[], tx: TransactionContext): Promise<void>;
  abstract saveItemValues(itemId: string, values: ItemValueView[], tx: TransactionContext): Promise<void>;
  abstract insertChanges(rows: ValueChangeWrite[], tx: TransactionContext): Promise<void>;
  /** The recorded changes of the given projects (every project when null), newest first; `correctionsOnly` keeps the entry corrections. */
  abstract listChanges(filter: { projectIds: string[] | null; correctionsOnly: boolean }): Promise<ValueChangeRow[]>;
}
