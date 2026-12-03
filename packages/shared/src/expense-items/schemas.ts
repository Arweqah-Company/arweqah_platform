import { z } from 'zod';

/** The three levels of the expense catalog: stamp (1) ← group (2) ← item (3). The level of a node never changes. */
export const EXPENSE_LEVELS = [1, 2, 3] as const;
export type ExpenseLevel = (typeof EXPENSE_LEVELS)[number];

/** The five stages a project budget line goes through; the figures of an expense node are counted per stage. */
export const EXPENSE_STAGES = ['planned', 'due', 'spent', 'unsettled', 'cancelled'] as const;
export type ExpenseStage = (typeof EXPENSE_STAGES)[number];

/** A stamp is created without a parent; a group goes under a stamp and an item under a group. */
export const createExpenseItemSchema = z.strictObject({
  parentId: z.uuid().nullish().transform((v) => v ?? null),
  name: z.string().trim().min(2).max(200),
});
export type CreateExpenseItemInput = z.infer<typeof createExpenseItemSchema>;

export const updateExpenseItemSchema = createExpenseItemSchema.omit({ parentId: true });
export type UpdateExpenseItemInput = z.infer<typeof updateExpenseItemSchema>;

export interface ExpenseStageFigure {
  stage: ExpenseStage;
  count: number;
  amount: number;
}

/** The figures of a node across the projects (its own and everything under it). All zero until project budgets exist. */
export interface ExpenseFigures {
  projects: number;
  budget: number;
  spent: number;
  byStage: ExpenseStageFigure[];
}

export interface ExpenseItemDto extends ExpenseFigures {
  id: string;
  parentId: string | null;
  level: ExpenseLevel;
  name: string;
  /** `1`, `1.3`, `1.3.2`: made by the API from the position; shown in the export only. */
  code: string;
  /** The names from the stamp down to this node. */
  path: string[];
  childrenCount: number;
  /** A node a budget line can pick: an item, or a group with no items. */
  selectable: boolean;
}

export interface ExpenseLineDto {
  project: string;
  deliverable: string;
  description: string | null;
  stage: ExpenseStage;
  budget: number;
  spent: number;
}

export interface ExpenseStatsDto extends ExpenseFigures {
  id: string;
  name: string;
  path: string[];
  remaining: number;
  lines: ExpenseLineDto[];
}
