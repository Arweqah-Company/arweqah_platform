import { z } from 'zod';
import { EXPENSE_STAGES, type ExpenseStage } from '../expense-items/schemas';

/** The stages that carry an amount actually spent. */
export const SPENT_STAGES: readonly ExpenseStage[] = ['spent', 'unsettled'];
export const isSpentStage = (stage: ExpenseStage): boolean => SPENT_STAGES.includes(stage);

const money = z.number().positive().max(999_999_999_999.99).multipleOf(0.01);

/** One budget line: an expense-catalog item on a deliverable of the plan, with its stage. */
export const budgetLineInputSchema = z
  .strictObject({
    expenseItemId: z.uuid(),
    description: z.string().trim().max(300).default(''),
    planned: money,
    expectedOn: z.iso.date().nullish().transform((v) => v ?? null),
    beneficiary: z.string().trim().max(200).default(''),
    stage: z.enum(EXPENSE_STAGES).default('planned'),
    spent: money.nullish().transform((v) => v ?? null),
  })
  .refine((v) => !isSpentStage(v.stage) || v.spent !== null, { path: ['spent'], message: 'spent_required' });
export type BudgetLineInput = z.infer<typeof budgetLineInputSchema>;

/** Several lines on one deliverable in one save (no item twice). */
export const addBudgetLinesSchema = z
  .strictObject({ deliverableId: z.uuid(), lines: z.array(budgetLineInputSchema).min(1).max(100) })
  .refine((v) => new Set(v.lines.map((l) => l.expenseItemId)).size === v.lines.length, { path: ['lines'], message: 'duplicate_item' });
export type AddBudgetLinesInput = z.infer<typeof addBudgetLinesSchema>;

/** An edit changes one line, its stage included; the deliverable and the catalog item stay. */
export const updateBudgetLineSchema = budgetLineInputSchema;
export type UpdateBudgetLineInput = BudgetLineInput;

export interface BudgetLineDto {
  id: string;
  deliverableId: string;
  deliverableName: string;
  /** The deliverable's number in the plan (`2`, `2.1` …) as the plan tree shows it. */
  deliverableCode: string;
  expenseItemId: string;
  itemName: string;
  /** Stamp, group, item. */
  path: string[];
  description: string;
  planned: number;
  spent: number;
  /** `planned − spent` for a line that counts; 0 for a cancelled one. */
  remaining: number;
  expectedOn: string | null;
  beneficiary: string;
  stage: ExpenseStage;
}

export interface CostFiguresDto {
  /** Contract value before tax (null when the project has no contract). */
  contractValue: number | null;
  /** The budget: planned amounts of the lines that are not cancelled. */
  budget: number;
  /** Expected = planned + due + spent (a line's own amount; cancelled and unsettled-as-spent follow the rules in the plan). */
  expected: number;
  spent: number;
  due: number;
  remaining: number;
  plannedOnly: number;
  /** Contract value − budget ÷ (1 + tax rate); null without a contract. */
  margin: number | null;
}

/** A deliverable of the plan a budget line can go on. */
export interface CostDeliverableDto {
  id: string;
  code: string;
  name: string;
}

/** A catalog node a budget line may pick (an item, or a group with no items), with its path. */
export interface CostCatalogItemDto {
  id: string;
  name: string;
  path: string[];
}

export interface ProjectCostsDto {
  figures: CostFiguresDto;
  lines: BudgetLineDto[];
  deliverables: CostDeliverableDto[];
  catalog: CostCatalogItemDto[];
}

export interface CostLevelRowDto {
  nodeId: string;
  name: string;
  path: string[];
  lines: number;
  deliverables: number;
  budget: number;
  spent: number;
  share: number;
  byStage: { stage: ExpenseStage; count: number; amount: number }[];
}

export const COST_LEVELS = ['stamp', 'group', 'item'] as const;
export type CostLevel = (typeof COST_LEVELS)[number];

export interface CostMonthRowDto {
  month: string;
  planned: number;
  due: number;
  spent: number;
}
