import { z } from 'zod';

/** A real calendar day (2026-13-45 is refused, not left for the database to fail on). */
const day = z.iso.date();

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

/** The working days of the project (0 = Sunday … 6 = Saturday, at least one) and its holidays, each on a date that is a working weekday, once. Durations and lags count only these. */
export const planCalendarSchema = z.strictObject({
  workDays: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine((d) => new Set(d).size === d.length),
  holidays: z.array(z.strictObject({ day, name: z.string().trim().min(1).max(100) })).max(400),
});
export type PlanCalendarDto = z.infer<typeof planCalendarSchema>;

/** The eight colours a plan row can be given (the artifact's set: petrol, green, sand, olive, brown, lavender, gold, grey); a project may give each its own name. */
export const PLAN_TONES = ['c1', 'c2', 'c4', 'mx1', 'mx2', 'mx3', 'mx4', 'ctl'] as const;
export type PlanTone = (typeof PLAN_TONES)[number];
export const planToneNamesSchema = z.partialRecord(z.enum(PLAN_TONES), z.string().trim().min(1).max(24));
export type PlanToneNames = z.infer<typeof planToneNamesSchema>;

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
  /** A free note on the row (any level). */
  note: z.string().trim().max(300).nullish().transform((v) => v ?? ''),
  /** The colour given to the row (any level), or none. */
  tone: z.enum(PLAN_TONES).nullish().transform((v) => v ?? null),
  /** A name the screen gives a row without an id so dependencies can point at it in the same save. */
  ref: z.string().max(64).nullish().transform((v) => v ?? null),
  dependencies: z.array(planDependencyInputSchema).max(20).default([]),
});
export type PlanItemInput = z.infer<typeof planItemInputSchema>;

/** The whole plan in its order: a save replaces the published plan with this list. */
export const savePlanSchema = z.strictObject({ items: z.array(planItemInputSchema).max(2000), dateMode: z.enum(PLAN_DATE_MODES).default('manual'), dataDate: day.nullish().transform((v) => v ?? null), calendar: planCalendarSchema.nullish().transform((v) => v ?? null), projectStart: day.nullish().transform((v) => v ?? null), toneNames: planToneNamesSchema.nullish().transform((v) => v ?? null) });
export type SavePlanInput = z.infer<typeof savePlanSchema>;

/** Updating the progress of one item that has nothing under it (does not need the plan's edit mode). */
export const planProgressSchema = z.strictObject({ progress: z.number().int().min(0).max(100) });
export type PlanProgressInput = z.infer<typeof planProgressSchema>;

/** The cycle of the baseline: none yet, proposed (saved, open), sent for approval (locked), approved (locked), or open again after a reopen (a reason is kept; saving a new baseline proposes it). */
export const BASELINE_STATES = ['none', 'proposed', 'submitted', 'approved', 'open'] as const;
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
  /** The row's position in the whole plan (1, 2, 3…): what is typed to point at it as a predecessor. */
  num: number;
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
  note: string;
  tone: PlanTone | null;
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
  predecessorNum: number;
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
  /** The day the baseline was approved (while it is approved) and the reason it was opened again (while it is open again). */
  baselineAt: string | null;
  baselineReason: string | null;
  /** The data date: progress is measured up to it (a line on the chart). */
  dataDate: string | null;
  /** The project's own dates: the plan starts on the start and should end by the end. */
  projectStart: string | null;
  projectEnd: string | null;
  /** The working days and holidays durations are counted in. */
  calendar: PlanCalendarDto;
  /** The names this project gave its row colours (the others keep the standard name). */
  toneNames: PlanToneNames;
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
  note: string;
  tone: PlanTone | null;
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
