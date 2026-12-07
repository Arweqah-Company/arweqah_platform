import { z } from 'zod';

/** The kinds of record of a project. Meeting, stakeholder and change request come in the next stages. */
export const RECORD_TYPES = ['risk', 'dec', 'stake', 'meet', 'lesson', 'corr', 'chg'] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

/** The kinds that are written now (the add form's first field). */
export const WRITABLE_RECORD_TYPES = ['risk', 'dec', 'lesson', 'corr'] as const;
export type WritableRecordType = (typeof WRITABLE_RECORD_TYPES)[number];

export const RISK_CATEGORIES = ['schedule', 'budget', 'quality', 'resources'] as const;
export const DECISION_STATUSES = ['open', 'decided'] as const;
export const LESSON_CATEGORIES = ['schedule', 'quality', 'cost', 'resources', 'communication', 'procurement'] as const;
export const LESSON_PHASES = ['setup', 'planning', 'execution', 'archive', 'closure'] as const;
export const CORRESPONDENCE_KINDS = ['mail', 'note', 'meeting'] as const;
export const RISK_STATUSES = ['open', 'closed'] as const;

const score = z.number().int().min(1).max(5);
const text = (max: number) => z.string().trim().max(max);
const required = (max: number) => z.string().trim().min(1).max(max);
const day = z.iso.date();
const person = z.uuid().nullish().transform((v) => v ?? null);
const common = { ownerUserId: person, recordedOn: day.nullish().transform((v) => v ?? null) };

const risk = z.strictObject({ type: z.literal('risk'), title: required(300), ...common, probability: score.default(3), impact: score.default(3), category: z.enum(RISK_CATEGORIES).default('schedule'), mitigation: text(2000).default(''), sharedWithOwner: z.boolean().default(false) });
const decision = z.strictObject({ type: z.literal('dec'), title: required(300), ...common, status: z.enum(DECISION_STATUSES).default('open'), details: text(4000).default('') });
const lesson = z.strictObject({ type: z.literal('lesson'), title: required(300), ...common, category: z.enum(LESSON_CATEGORIES), phase: z.enum(LESSON_PHASES), whatHappened: required(4000), recommendation: required(4000) });
const correspondence = z.strictObject({ type: z.literal('corr'), title: required(300), ...common, kind: z.enum(CORRESPONDENCE_KINDS).default('mail'), deliverableId: z.uuid().nullish().transform((v) => v ?? null) });

/** One form for every kind: the first field is the kind, the rest follow it. */
export const recordInputSchema = z.discriminatedUnion('type', [risk, decision, lesson, correspondence]);
export type RecordInput = z.infer<typeof recordInputSchema>;

/** Closing a risk needs what was done about it, or why it is no longer a risk. */
export const closeRiskSchema = z.strictObject({ outcome: required(2000) });
export type CloseRiskInput = z.infer<typeof closeRiskSchema>;

export const recordListQuerySchema = z.object({ search: z.string().trim().max(100).optional(), type: z.enum(RECORD_TYPES).optional(), status: z.string().trim().max(20).optional(), owner: z.uuid().optional() });
export type RecordListQuery = z.infer<typeof recordListQuerySchema>;

export interface RecordPersonDto {
  nameAr: string;
  nameEn: string;
}

/** The risk grade: probability × impact; 15 and over is high, 8 and over medium, the rest low. */
export type RiskGrade = 'high' | 'medium' | 'low';
export const riskGrade = (probability: number, impact: number): RiskGrade => {
  const severity = probability * impact;
  return severity >= 15 ? 'high' : severity >= 8 ? 'medium' : 'low';
};

export interface RecordRowDto {
  id: string;
  type: RecordType;
  title: string;
  owner: RecordPersonDto | null;
  ownerUserId: string | null;
  recordedOn: string;
  /** Risk: `open` / `closed`; decision: `open` / `decided`; the other kinds have none. */
  status: string | null;
  /** The risk's probability × impact, null for the other kinds. */
  severity: number | null;
  sharedWithOwner: boolean;
}

export interface RecordDetailDto extends RecordRowDto {
  /** The fields that belong to the kind (see `recordInputSchema`), without the common ones. */
  data: Record<string, unknown>;
}

export interface RecordsDto {
  rows: RecordRowDto[];
  /** The kinds the caller's team role may read (the filter's choices). */
  types: RecordType[];
}
