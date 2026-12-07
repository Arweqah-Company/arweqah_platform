import { z } from 'zod';
import { valueReasonSchema } from './value-changes';

/** A target is `main` (a headline result) or `support`; main ones are listed first. */
export const TARGET_KINDS = ['main', 'support'] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];

/** Where the achieved value of a target comes from: the sum of its direct works, or the latest manual measurement. */
export const TARGET_SOURCES = ['works', 'manual'] as const;
export type TargetSource = (typeof TARGET_SOURCES)[number];

export const TARGET_WORK_STATUSES = ['not_started', 'in_progress', 'stalled', 'done'] as const;
export type TargetWorkStatus = (typeof TARGET_WORK_STATUSES)[number];

/** A direct work adds its achieved quantity to the target; an indirect one only supports it. */
export const TARGET_CONTRIBUTIONS = ['direct', 'indirect'] as const;
export type TargetContribution = (typeof TARGET_CONTRIBUTIONS)[number];

const count = z.number().int().min(0).max(1_000_000_000);
const positiveCount = z.number().int().min(1).max(1_000_000_000);
const date = z.iso.date();
const maybeDate = date.nullish().transform((v) => v ?? null);

export const targetInputSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(200),
    kind: z.enum(TARGET_KINDS).default('support'),
    indicator: z.string().trim().min(1).max(200),
    unit: z.string().trim().min(1).max(60),
    targetValue: positiveCount,
    source: z.enum(TARGET_SOURCES).default('works'),
    ownerUserId: z.uuid().nullish().transform((v) => v ?? null),
    periodFrom: maybeDate,
    periodTo: maybeDate,
    note: z.string().trim().max(2000).default(''),
    sharedWithOwner: z.boolean().default(false),
  })
  .refine((v) => !v.periodFrom || !v.periodTo || v.periodFrom <= v.periodTo, { path: ['periodTo'], message: 'period_order' });
export type TargetInput = z.infer<typeof targetInputSchema>;

/** An edit keeps the source (chosen once, when the target is added). */
export const targetUpdateSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(200),
    kind: z.enum(TARGET_KINDS),
    indicator: z.string().trim().min(1).max(200),
    unit: z.string().trim().min(1).max(60),
    targetValue: positiveCount,
    ownerUserId: z.uuid().nullish().transform((v) => v ?? null),
    periodFrom: maybeDate,
    periodTo: maybeDate,
    note: z.string().trim().max(2000).default(''),
    sharedWithOwner: z.boolean().default(false),
    /** Why the target value changes (FR-275); required when it does. */
    reason: valueReasonSchema.optional(),
  })
  .refine((v) => !v.periodFrom || !v.periodTo || v.periodFrom <= v.periodTo, { path: ['periodTo'], message: 'period_order' });
export type TargetUpdateInput = z.infer<typeof targetUpdateSchema>;

export const targetWorkInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(200),
  kind: z.string().trim().max(80).default(''),
  ownerUserId: z.uuid(),
  dueOn: maybeDate,
  status: z.enum(TARGET_WORK_STATUSES).default('not_started'),
  contribution: z.enum(TARGET_CONTRIBUTIONS).default('direct'),
  planned: count.default(0),
  notes: z.string().trim().max(2000).default(''),
});
export type TargetWorkInput = z.infer<typeof targetWorkInputSchema>;

/** Moves the achieved quantity of a direct work (the new value, not the difference). */
export const targetQuantitySchema = z.strictObject({ achieved: count, note: z.string().trim().max(500).default('') });
export type TargetQuantityInput = z.infer<typeof targetQuantitySchema>;

export const targetMeasurementSchema = z.strictObject({ measuredOn: date, value: count, note: z.string().trim().max(500).default('') });
export type TargetMeasurementInput = z.infer<typeof targetMeasurementSchema>;

/** A person shown by name in both languages (the page picks the one of the interface). */
export interface TargetPersonDto {
  nameAr: string;
  nameEn: string;
}

export interface TargetWorkDto {
  id: string;
  name: string;
  kind: string;
  ownerUserId: string;
  owner: TargetPersonDto | null;
  dueOn: string | null;
  overdue: boolean;
  status: TargetWorkStatus;
  contribution: TargetContribution;
  planned: number;
  achieved: number;
  notes: string;
}

export interface TargetWorkUpdateDto {
  id: string;
  by: TargetPersonDto | null;
  from: number;
  to: number;
  note: string;
  at: string;
}

export interface TargetMeasurementDto {
  id: string;
  measuredOn: string;
  value: number;
  note: string;
  recordedBy: TargetPersonDto | null;
  /** True for the latest measurement by date (the one that is the achieved value). */
  latest: boolean;
}

export interface TargetRowDto {
  id: string;
  name: string;
  kind: TargetKind;
  indicator: string;
  unit: string;
  targetValue: number;
  achieved: number;
  /** Achieved ÷ target × 100, rounded and held between 0 and 100. */
  percent: number;
  source: TargetSource;
  ownerUserId: string | null;
  owner: TargetPersonDto | null;
  periodFrom: string | null;
  periodTo: string | null;
  note: string;
  /** Shown to the owner party in its portal (when the section «Targets» is shared). */
  sharedWithOwner: boolean;
  worksCount: number;
}

export interface TargetDetailDto extends TargetRowDto {
  works: TargetWorkDto[];
  /** The sum planned over the direct works. */
  plannedInWorks: number;
  measurements: TargetMeasurementDto[];
}

export interface TargetsDto {
  rows: TargetRowDto[];
  /** Units used before in this project, offered as suggestions. */
  units: string[];
  indicators: string[];
}

export const targetListQuerySchema = z.object({ search: z.string().trim().max(100).optional(), kind: z.enum(TARGET_KINDS).optional(), owner: z.uuid().optional(), reached: z.enum(['yes', 'no']).optional() });
export type TargetListQuery = z.infer<typeof targetListQuerySchema>;
