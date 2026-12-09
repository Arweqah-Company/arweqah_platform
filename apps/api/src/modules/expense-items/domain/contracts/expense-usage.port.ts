import type { ExpenseUsage } from '../types/expense-item.types';

/** What project budgets and spending say about the catalog: the projects module implements it (a stand-in answers zeros until then). */
export abstract class ExpenseUsagePort {
  /** For every node (the key), the figures of the node ids given (the node and everything under it): distinct projects, budget, spent, per stage and the lines. */
  abstract usageOf(subtrees: Map<string, string[]>): Promise<Map<string, ExpenseUsage>>;
}
