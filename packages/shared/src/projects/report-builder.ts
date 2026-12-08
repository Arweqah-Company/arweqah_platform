import { z } from 'zod';
import { projectKeyOf } from '../project-roles/catalog';
import type { DetailCell } from './reports';
import { LESSON_CATEGORIES, LESSON_PHASES, RISK_CATEGORIES } from './records';
import { INVOICE_STAGES } from './settings';
import { PROJECT_REQUEST_ORIGINS, PROJECT_REQUEST_PRIORITIES, PROJECT_REQUEST_TYPES } from './requests';

/** The sources a custom report can read, each behind the key of its own page. */
export const REPORT_SOURCES = ['plan', 'risks', 'decisions', 'lessons', 'payments', 'costs', 'requests'] as const;
export type ReportSource = (typeof REPORT_SOURCES)[number];

export const REPORT_FIELD_TYPES = ['text', 'number', 'money', 'percent', 'date', 'choice', 'flag'] as const;
export type ReportFieldType = (typeof REPORT_FIELD_TYPES)[number];

export interface ReportFieldDef {
  id: string;
  type: ReportFieldType;
  /** May be the grouping field of a report. */
  groupable: boolean;
  /** The values of a `choice` field (the screen names them). */
  choices?: readonly string[];
}

const f = (id: string, type: ReportFieldType, groupable = false, choices?: readonly string[]): ReportFieldDef => ({ id, type, groupable, ...(choices ? { choices } : {}) });
const GRADES = ['high', 'medium', 'low'] as const;

/** The fields of each source: defined once, read by the server (validation and the engine) and by the screen (what to offer). */
export const REPORT_SOURCE_FIELDS: Record<ReportSource, readonly ReportFieldDef[]> = {
  plan: [f('wbs', 'text'), f('name', 'text'), f('phase', 'text', true), f('level', 'number', true), f('leaf', 'flag', true), f('assignee', 'text', true), f('start', 'date'), f('end', 'date'), f('progress', 'percent'), f('status', 'choice', true, ['not_started', 'in_progress', 'done', 'late']), f('milestone', 'flag', true), f('actualStart', 'date'), f('actualEnd', 'date'), f('bindingDate', 'date'), f('baselineStart', 'date'), f('baselineEnd', 'date'), f('deviation', 'number'), f('conflict', 'flag', true), f('note', 'text')],
  risks: [f('title', 'text'), f('category', 'choice', true, RISK_CATEGORIES), f('probability', 'number', true), f('impact', 'number', true), f('severity', 'number'), f('grade', 'choice', true, GRADES), f('status', 'choice', true, ['open', 'closed']), f('owner', 'text', true), f('recordedOn', 'date'), f('shared', 'flag', true)],
  decisions: [f('title', 'text'), f('status', 'choice', true, ['open', 'decided']), f('owner', 'text', true), f('recordedOn', 'date'), f('shared', 'flag', true)],
  lessons: [f('title', 'text'), f('category', 'choice', true, LESSON_CATEGORIES), f('phase', 'choice', true, LESSON_PHASES), f('owner', 'text', true), f('recordedOn', 'date')],
  payments: [f('payment', 'text'), f('percent', 'percent'), f('amount', 'money'), f('dueOn', 'date'), f('step', 'choice', true, [...INVOICE_STAGES.map((st) => st.id), 'done']), f('late', 'flag', true)],
  costs: [f('code', 'text'), f('deliverable', 'text', true), f('item', 'text', true), f('description', 'text'), f('planned', 'money'), f('spent', 'money'), f('remaining', 'money'), f('expectedOn', 'date'), f('beneficiary', 'text', true)],
  requests: [f('code', 'text'), f('title', 'text'), f('type', 'choice', true, PROJECT_REQUEST_TYPES), f('origin', 'choice', true, PROJECT_REQUEST_ORIGINS), f('priority', 'choice', true, PROJECT_REQUEST_PRIORITIES), f('holder', 'choice', true, ['team', 'owner', 'none']), f('assignee', 'text', true), f('createdBy', 'text', true), f('dueAt', 'date'), f('createdAt', 'date'), f('cancelled', 'flag', true), f('shared', 'flag', true), f('rejected', 'flag', true)],
};

/** The team key of the page behind each source: a source is offered and run only for a role that holds it. */
export const REPORT_SOURCE_KEY: Record<ReportSource, string> = {
  plan: projectKeyOf('plan', 'view'),
  risks: projectKeyOf('records', 'risk_view'),
  decisions: projectKeyOf('records', 'dec_view'),
  lessons: projectKeyOf('records', 'lesson_view'),
  payments: projectKeyOf('payments', 'view'),
  costs: projectKeyOf('costs', 'view'),
  requests: projectKeyOf('requests', 'view'),
};

export const REPORT_FILTER_OPS = ['contains', 'eq', 'neq', 'gte', 'lte', 'in', 'empty', 'notEmpty'] as const;
export type ReportFilterOp = (typeof REPORT_FILTER_OPS)[number];

/** What may be asked of each kind of field. */
export const REPORT_OPS_BY_TYPE: Record<ReportFieldType, readonly ReportFilterOp[]> = {
  text: ['contains', 'eq', 'neq', 'empty', 'notEmpty'],
  number: ['eq', 'gte', 'lte', 'empty', 'notEmpty'],
  money: ['eq', 'gte', 'lte', 'empty', 'notEmpty'],
  percent: ['eq', 'gte', 'lte', 'empty', 'notEmpty'],
  date: ['eq', 'gte', 'lte', 'empty', 'notEmpty'],
  choice: ['in', 'empty', 'notEmpty'],
  flag: ['eq'],
};

export const MAX_REPORT_COLUMNS = 30;
export const MAX_REPORT_FILTERS = 20;
/** The most rows a custom report returns; the screen says when it was cut. */
export const MAX_REPORT_ROWS = 5000;
/** The id of the count column of a grouped report. */
export const REPORT_COUNT_COLUMN = '_count';

const id = z.string().trim().min(1).max(40);

export const reportFilterSchema = z.strictObject({
  field: id,
  op: z.enum(REPORT_FILTER_OPS),
  value: z.union([z.string().max(200), z.number(), z.array(z.string().max(60)).max(30)]).nullable().default(null),
});
export type ReportFilter = z.infer<typeof reportFilterSchema>;

export const reportDefinitionSchema = z.strictObject({
  source: z.enum(REPORT_SOURCES),
  columns: z.array(id).min(1).max(MAX_REPORT_COLUMNS),
  filters: z.array(reportFilterSchema).max(MAX_REPORT_FILTERS).default([]),
  groupBy: id.nullable().default(null),
  sort: z.strictObject({ field: id, dir: z.enum(['asc', 'desc']) }).nullable().default(null),
});
export type ReportDefinition = z.infer<typeof reportDefinitionSchema>;

export const savedReportInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  definition: reportDefinitionSchema,
  shared: z.boolean().default(false),
});
export type SavedReportInput = z.infer<typeof savedReportInputSchema>;

/** What a run returns: the same table as a fixed detailed report, plus how many rows matched (the table holds at most `MAX_REPORT_ROWS`). */
export interface CustomReportResultDto {
  source: ReportSource;
  columns: string[];
  rows: Record<string, DetailCell>[];
  totals: Record<string, DetailCell> | null;
  matched: number;
  truncated: boolean;
}

export interface ReportSourceDto {
  source: ReportSource;
  /** The fields of the source (the screen names them). */
  fields: readonly ReportFieldDef[];
}

export interface SavedReportDto {
  id: string;
  name: string;
  definition: ReportDefinition;
  shared: boolean;
  mine: boolean;
  createdByName: string;
  updatedAt: string;
  /** False when the caller's role lacks the key of the report's source: shown locked, not run. */
  runnable: boolean;
}

export interface SavedReportsDto {
  reports: SavedReportDto[];
}

/** The columns a run returns: the chosen ones, or for a grouped report the grouping field, the count, and the chosen number, amount and percent columns (summed or averaged per group). */
export function reportOutputColumns(def: ReportDefinition): string[] {
  if (!def.groupBy) return def.columns;
  const rolled = def.columns.filter((c) => c !== def.groupBy && ['money', 'number', 'percent'].includes(REPORT_SOURCE_FIELDS[def.source].find((f) => f.id === c)?.type ?? ''));
  return [def.groupBy, REPORT_COUNT_COLUMN, ...rolled];
}
