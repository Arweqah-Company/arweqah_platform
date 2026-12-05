import { z } from 'zod';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** How an activity depends on another: FS finish to start (the usual), SS start to start, FF finish to finish, SF start to finish. */
export const DEPENDENCY_TYPES = ['FS', 'SS', 'FF', 'SF'] as const;
export type DependencyType = (typeof DEPENDENCY_TYPES)[number];

/** One dependency of an item on another (`pred` is the other row's id, or the `ref` the screen gave a row that has no id yet) with a lag in days (negative = lead). */
export const planDependencyInputSchema = z.strictObject({
  pred: z.string().min(1).max(64),
  type: z.enum(DEPENDENCY_TYPES).default('FS'),
  lag: z.number().int().min(-365).max(365).default(0),
});
export type PlanDependencyInput = z.infer<typeof planDependencyInputSchema>;

/** How the dates of the plan are filled: typed by hand, or calculated from the project start, the durations and the dependencies. */
export const PLAN_DATE_MODES = ['manual', 'auto'] as const;
export type PlanDateMode = (typeof PLAN_DATE_MODES)[number];

/** One row of the plan the screen sends when the plan is saved: its level (0 stage, 1 deliverable, 2 general activity, 3 detailed activity), name, and for an item with nothing under it the planned dates, progress and the one person in charge. Items keep their `id` between saves (new ones have none). */
export const planItemInputSchema = z.strictObject({
  id: z.uuid().nullish().transform((v) => v ?? null),
  level: z.number().int().min(0).max(3),
  name: z.string().trim().min(1).max(200),
  start: day.nullish().transform((v) => v ?? null),
  end: day.nullish().transform((v) => v ?? null),
  progress: z.number().int().min(0).max(100).default(0),
  assigneeUserId: z.uuid().nullish().transform((v) => v ?? null),
  milestone: z.boolean().default(false),
  /** Real dates, once the work began / ended. */
  actualStart: day.nullish().transform((v) => v ?? null),
  actualEnd: day.nullish().transform((v) => v ?? null),
  /** «Not earlier than»: the activity may not start before this day. */
  noEarlierThan: day.nullish().transform((v) => v ?? null),
  /** The binding date: the day the activity must end by. */
  bindingDate: day.nullish().transform((v) => v ?? null),
  /** A name the screen gives a row without an id so dependencies can point at it in the same save. */
  ref: z.string().max(64).nullish().transform((v) => v ?? null),
  dependencies: z.array(planDependencyInputSchema).max(20).default([]),
});
export type PlanItemInput = z.infer<typeof planItemInputSchema>;

/** The whole plan in its order: a save replaces the published plan with this list. */
export const savePlanSchema = z.strictObject({ items: z.array(planItemInputSchema).max(2000), dateMode: z.enum(PLAN_DATE_MODES).default('manual'), dataDate: day.nullish().transform((v) => v ?? null) });
export type SavePlanInput = z.infer<typeof savePlanSchema>;

/** Updating the progress of one item that has nothing under it (does not need the plan's edit mode). */
export const planProgressSchema = z.strictObject({ progress: z.number().int().min(0).max(100) });
export type PlanProgressInput = z.infer<typeof planProgressSchema>;

/** The cycle of the baseline: none yet, proposed (open), sent for approval (locked) or approved (locked). */
export const BASELINE_STATES = ['none', 'proposed', 'submitted', 'approved'] as const;
export type BaselineState = (typeof BASELINE_STATES)[number];

/** `set` copies the current dates into the baseline (proposed); `submit` sends it for approval (locks the plan's dates and structure); `approve` approves it (still locked); `reopen` opens it again with a required reason. */
export const baselineActionSchema = z.strictObject({ action: z.enum(['set', 'submit', 'approve', 'reopen']), reason: z.string().trim().min(3).max(500).optional() });
export type BaselineActionInput = z.infer<typeof baselineActionSchema>;

export type PlanItemStatus = 'not_started' | 'in_progress' | 'done' | 'late';

/** A row as the screen shows it: the saved fields plus what is computed from the tree (numbering, whether it has children, dates and progress of a parent from its children, status). */
export interface PlanRowDto {
  id: string;
  parentId: string | null;
  level: number;
  /** `1.2.1` */
  wbs: string;
  name: string;
  /** True when nothing is under it: only such a row takes dates, progress, a person in charge and a milestone mark. */
  leaf: boolean;
  start: string | null;
  end: string | null;
  /** Calendar days from start to end, both included. */
  days: number;
  /** 0–100; a parent's is the average of its leaves weighted by their days. */
  progress: number;
  status: PlanItemStatus | null;
  milestone: boolean;
  assignee: { userId: string; nameAr: string; nameEn: string } | null;
  dependencies: PlanDependencyDto[];
  actualStart: string | null;
  actualEnd: string | null;
  noEarlierThan: string | null;
  bindingDate: string | null;
  baselineStart: string | null;
  baselineEnd: string | null;
  /** Days the end is after the baseline end (negative = before it); null without a baseline. */
  deviation: number | null;
  /** True when a dependency is not respected by the dates. */
  conflict: boolean;
}

export interface PlanDependencyDto {
  predecessorId: string;
  /** The WBS number of the predecessor, for «3FS+2». */
  predecessorWbs: string;
  type: DependencyType;
  lag: number;
}

export interface PlanDto {
  /** 3 = detailed activity is the last level, 2 = general activity. */
  lastLevel: 3 | 2;
  rows: PlanRowDto[];
  /** Today (Riyadh) the statuses were computed for. */
  today: string;
  dateMode: PlanDateMode;
  baselineState: BaselineState;
  /** The data date: progress is measured up to it (a line on the chart). */
  dataDate: string | null;
  /** The project's own dates: the plan starts on the start and should end by the end. */
  projectStart: string | null;
  projectEnd: string | null;
  /** The people of the project team: whom a leaf can be given to. */
  team: { userId: string; nameAr: string; nameEn: string }[];
}

/** A plan item as stored: what the rules need to number and total the tree. */
export interface PlanStoredItem {
  id: string;
  parentId: string | null;
  level: number;
  name: string;
  start: string | null;
  end: string | null;
  progress: number;
  assigneeUserId: string | null;
  milestone: boolean;
  dependencies: { predecessorId: string; type: DependencyType; lag: number }[];
  actualStart: string | null;
  actualEnd: string | null;
  noEarlierThan: string | null;
  bindingDate: string | null;
  baselineStart: string | null;
  baselineEnd: string | null;
}

/** The saved draft of the plan (null when there is none): the rows as the screen sent them, who saved it and when. */
export interface PlanDraftDto {
  items: PlanItemInput[];
  savedAt: string;
  savedByNameAr: string | null;
  savedByNameEn: string | null;
}
