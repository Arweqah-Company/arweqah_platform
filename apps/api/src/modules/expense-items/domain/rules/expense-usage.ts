import { EXPENSE_STAGES } from '@arweqah-platform/shared';
import type { ExpenseUsage } from '../types/expense-item.types';

/** A node no project uses: zero everywhere and no lines. */
export const emptyUsage = (): ExpenseUsage => ({ projects: 0, budget: 0, spent: 0, byStage: EXPENSE_STAGES.map((stage) => ({ stage, count: 0, amount: 0 })), lines: [] });

export const isUsed = (usage: ExpenseUsage): boolean => usage.budget > 0 || usage.spent > 0 || usage.lines.length > 0;
