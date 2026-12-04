import { z } from 'zod';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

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
});
export type PlanItemInput = z.infer<typeof planItemInputSchema>;

/** The whole plan in its order: a save replaces the published plan with this list. */
export const savePlanSchema = z.strictObject({ items: z.array(planItemInputSchema).max(2000) });
export type SavePlanInput = z.infer<typeof savePlanSchema>;

/** Updating the progress of one item that has nothing under it (does not need the plan's edit mode). */
export const planProgressSchema = z.strictObject({ progress: z.number().int().min(0).max(100) });
export type PlanProgressInput = z.infer<typeof planProgressSchema>;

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
}

export interface PlanDto {
  /** 3 = detailed activity is the last level, 2 = general activity. */
  lastLevel: 3 | 2;
  rows: PlanRowDto[];
  /** Today (Riyadh) the statuses were computed for. */
  today: string;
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
}

/** The saved draft of the plan (null when there is none): the rows as the screen sent them, who saved it and when. */
export interface PlanDraftDto {
  items: PlanItemInput[];
  savedAt: string;
  savedByNameAr: string | null;
  savedByNameEn: string | null;
}
