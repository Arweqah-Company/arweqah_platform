import { Injectable } from '@nestjs/common';
import { EXPENSE_STAGES } from '@arweqah-platform/shared';
import { ExpenseUsagePort } from '../../../expense-items/domain/contracts/expense-usage.port';
import type { ExpenseUsage } from '../../../expense-items/domain/types/expense-item.types';
import { ProjectBudgetRepository } from '../../domain/contracts/project-budget.repository';
import { counts, spentOf } from '../../domain/rules/cost-figures';
import type { BudgetUsageRow } from '../../domain/types/project-budget.types';

const usageOf = (rows: BudgetUsageRow[]): ExpenseUsage => ({
  projects: new Set(rows.map((r) => r.projectId)).size,
  budget: rows.filter(counts).reduce((n, r) => n + r.planned, 0),
  spent: rows.filter(counts).reduce((n, r) => n + spentOf(r), 0),
  byStage: EXPENSE_STAGES.map((stage) => {
    const of = rows.filter((r) => r.stage === stage);
    return { stage, count: of.length, amount: of.reduce((n, r) => n + (stage === 'spent' || stage === 'unsettled' ? spentOf(r) : r.planned), 0) };
  }),
  lines: rows.map((r) => ({ project: r.projectName, deliverable: r.deliverableName, description: r.description || null, stage: r.stage, budget: r.planned, spent: spentOf(r) })),
});

/** The real answer for the expense catalog: what the projects' budget lines say about each node and everything under it. */
@Injectable()
export class ProjectExpenseUsageAdapter extends ExpenseUsagePort {
  constructor(private readonly budget: ProjectBudgetRepository) {
    super();
  }

  async usageOf(subtrees: Map<string, string[]>): Promise<Map<string, ExpenseUsage>> {
    const rows = await this.budget.usageOf([...new Set([...subtrees.values()].flat())]);
    return new Map([...subtrees].map(([key, ids]) => [key, usageOf(rows.filter((r) => ids.includes(r.expenseItemId)))]));
  }
}
