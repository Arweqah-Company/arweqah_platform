import type { ExpenseStage } from '@arweqah-platform/shared';

export interface BudgetLineView {
  id: string;
  projectId: string;
  deliverableId: string;
  expenseItemId: string;
  description: string;
  planned: number;
  spent: number | null;
  expectedOn: string | null;
  beneficiary: string;
  stage: ExpenseStage;
  createdAt: Date;
}

export interface BudgetLineWrite {
  deliverableId: string;
  expenseItemId: string;
  description: string;
  planned: number;
  expectedOn: string | null;
  beneficiary: string;
  stage: ExpenseStage;
  spent: number | null;
  createdBy: string;
}

export type BudgetLinePatch = Partial<Omit<BudgetLineWrite, 'deliverableId' | 'createdBy'>>;

/** A line with the names the catalog page shows. */
export interface BudgetUsageRow extends BudgetLineView {
  projectName: string;
  deliverableName: string;
}
