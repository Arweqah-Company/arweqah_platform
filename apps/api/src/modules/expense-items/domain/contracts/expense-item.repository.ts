import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ExpenseNode, ExpenseNodeWrite } from '../types/expense-item.types';

export abstract class ExpenseItemRepository {
  abstract listAll(): Promise<ExpenseNode[]>;
  abstract find(id: string): Promise<ExpenseNode | null>;
  /** True when a live sibling (same parent, or another stamp) has this name; the comparison ignores case and edge spaces. */
  abstract nameTaken(parentId: string | null, name: string, exceptId?: string): Promise<boolean>;
  /** Adds the node with the next position among its siblings and the code made from its parent's (a deleted position is never reused). */
  abstract insert(data: ExpenseNodeWrite, tx: TransactionContext): Promise<string>;
  abstract rename(id: string, name: string, tx: TransactionContext): Promise<void>;
  abstract softDelete(id: string, tx: TransactionContext): Promise<void>;
  abstract childrenCount(id: string): Promise<number>;
  abstract count(): Promise<number>;
}
