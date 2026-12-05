import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { BudgetLinePatch, BudgetUsageRow, BudgetLineView, BudgetLineWrite } from '../types/project-budget.types';

export abstract class ProjectBudgetRepository {
  /** Every line of a project, oldest first. */
  abstract list(projectId: string): Promise<BudgetLineView[]>;
  abstract find(projectId: string, id: string): Promise<BudgetLineView | null>;
  /** The catalog items already used on a deliverable. */
  abstract itemsOn(deliverableId: string): Promise<string[]>;
  abstract insertMany(projectId: string, lines: BudgetLineWrite[], tx: TransactionContext): Promise<string[]>;
  abstract update(id: string, patch: BudgetLinePatch, tx: TransactionContext): Promise<void>;
  abstract remove(id: string, tx: TransactionContext): Promise<void>;
  /** The lines on these catalog items in every project, with the project's and the deliverable's names (for the catalog's usage figures). */
  abstract usageOf(itemIds: string[]): Promise<BudgetUsageRow[]>;
  /** How many of these plan items carry budget lines (a deliverable with lines cannot leave the plan). */
  abstract countOnDeliverables(projectId: string, deliverableIds: string[]): Promise<number>;
}
