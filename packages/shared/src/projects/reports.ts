import { z } from 'zod';

/** The status a report declares (chosen by hand); the computed one is a suggestion beside it (FR-276). */
export const REPORT_STATUSES = ['on_track', 'at_risk', 'off_track'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export const REPORT_STATES = ['draft', 'issued'] as const;
export type ReportState = (typeof REPORT_STATES)[number];
export const REPORT_FREQUENCIES = ['weekly', 'biweekly', 'monthly'] as const;
export const REPORT_OWNER_DETAILS = ['summary', 'detailed'] as const;

/** The sections a report can switch on or off. The first five are locked (always in the report); the rest are optional. */
export const REPORT_LOCKED_SECTIONS = ['status', 'progress', 'deliverables', 'asks', 'risks'] as const;
export const REPORT_OPTIONAL_SECTIONS = ['payments', 'costs', 'changes', 'lessons', 'upcoming', 'closing_note', 'attachments'] as const;
export type ReportOptionalSection = (typeof REPORT_OPTIONAL_SECTIONS)[number];
/** The optional sections the owner party's copy can never have, whatever the settings say. */
export const REPORT_INTERNAL_ONLY_SECTIONS = ['costs', 'lessons'] as const;
export const REPORT_OWNER_SECTIONS = REPORT_OPTIONAL_SECTIONS.filter((s) => !(REPORT_INTERNAL_ONLY_SECTIONS as readonly string[]).includes(s));

/** Thresholds of the computed status: a report is on track up to `onTrack`, at risk up to `atRisk`, off track beyond (points of progress behind plan, and percent of deliverables late). */
export const reportThresholdsSchema = z.strictObject({
  onTrackGap: z.number().int().min(0).max(100),
  atRiskGap: z.number().int().min(0).max(100),
  onTrackLate: z.number().int().min(0).max(100),
  atRiskLate: z.number().int().min(0).max(100),
}).refine((t) => t.onTrackGap <= t.atRiskGap && t.onTrackLate <= t.atRiskLate, { message: 'REPORT_THRESHOLDS_ORDER' });
export type ReportThresholds = z.infer<typeof reportThresholdsSchema>;
export const DEFAULT_REPORT_THRESHOLDS: ReportThresholds = { onTrackGap: 5, atRiskGap: 15, onTrackLate: 10, atRiskLate: 25 };

export const reportSettingsSchema = z.strictObject({
  frequency: z.enum(REPORT_FREQUENCIES),
  ownerDetail: z.enum(REPORT_OWNER_DETAILS),
  ownerSections: z.array(z.enum(REPORT_OPTIONAL_SECTIONS)).max(REPORT_OPTIONAL_SECTIONS.length),
  thresholds: reportThresholdsSchema,
});
export type ReportSettingsInput = z.infer<typeof reportSettingsSchema>;
export type ReportSettingsDto = ReportSettingsInput;

const day = z.iso.date();
const comment = z.string().trim().max(1000);
const extraSection = z.strictObject({ title: z.string().trim().min(1).max(120), body: z.string().trim().max(4000).default('') });

export const MAX_REPORT_FILES = 5;
const reportFileSchema = z.strictObject({ fileId: z.uuid(), name: z.string().trim().min(1).max(250) });
export type ReportFileDto = z.infer<typeof reportFileSchema>;

/** The part of a report the team writes: what is on, a comment under each section, and the extra «detailed views». */
export const reportSectionsSchema = z.strictObject({
  on: z.array(z.enum(REPORT_OPTIONAL_SECTIONS)).max(REPORT_OPTIONAL_SECTIONS.length).default([]),
  comments: z.record(z.string().max(30), comment).default({}),
  extra: z.array(extraSection).max(10).default([]),
  /** Files uploaded in the report (the «attachments» section): at most five, fixed once the report is issued. */
  files: z.array(reportFileSchema).max(MAX_REPORT_FILES).default([]),
});
export type ReportSections = z.infer<typeof reportSectionsSchema>;

/** A new draft: the next number is given by the server; the period must run forward. */
export const reportCreateSchema = z.strictObject({ periodFrom: day, periodTo: day }).refine((r) => r.periodFrom <= r.periodTo, { message: 'REPORT_PERIOD' });
export type ReportCreateInput = z.infer<typeof reportCreateSchema>;

/** Saving a draft. The summary may be empty while it is a draft; issuing needs three letters or more. */
export const reportDraftSchema = z.strictObject({
  periodFrom: day,
  periodTo: day,
  declaredStatus: z.enum(REPORT_STATUSES),
  summary: z.string().trim().max(4000),
  sharedWithOwner: z.boolean().default(false),
  sections: reportSectionsSchema,
}).refine((r) => r.periodFrom <= r.periodTo, { message: 'REPORT_PERIOD' });
export type ReportDraftInput = z.infer<typeof reportDraftSchema>;

export const MIN_REPORT_SUMMARY = 3;

/** The figures of a report: live for a draft, frozen at issue. */
export interface ReportDeliverableDto { code: string; name: string; progress: number; end: string | null; daysLate: number }
export interface ReportRiskDto { id: string; title: string; grade: 'high' | 'medium' | 'low'; severity: number }
/** A request the owner party holds now (open and not cancelled): what the report «asks» of it. */
export interface ReportAskDto { code: string; title: string; dueAt: string; shared: boolean }

/** The data of the optional sections, kept with the figures (frozen at issue). A section a reader may not see is left out for them. */
export interface ReportExtrasDto {
  payments?: { contractValue: number | null; collected: number | null; rows: { name: string; percent: number; amount: number | null; dueOn: string | null; late: boolean }[] };
  costs?: { budget: number; spent: number; remaining: number; due: number };
  changes?: { rows: { seq: number; title: string; status: string; valueImpact: number; durationImpact: number }[] };
  lessons?: { rows: { title: string; category: string }[] };
}

export interface ReportFiguresDto {
  /** What the owner party is asked for (older issued reports have none). */
  asks?: ReportAskDto[];
  extras?: ReportExtrasDto;
  computedStatus: ReportStatus;
  /** Why the computed status is what it is (the gap and the share of late deliverables). */
  gap: number;
  lateShare: number;
  progress: number;
  planned: number;
  deliverables: number;
  done: number;
  inProgress: number;
  late: ReportDeliverableDto[];
  lateCount: number;
  risks: ReportRiskDto[];
  /** The top risks among those the team shared with the owner party: what the owner party's copy shows (kept at issue, so a later change of sharing does not rewrite an issued report). */
  sharedRisks: ReportRiskDto[];
}

export interface ReportRowDto {
  id: string;
  number: number;
  periodFrom: string;
  periodTo: string;
  declaredStatus: ReportStatus;
  state: ReportState;
  sharedWithOwner: boolean;
  issuedAt: string | null;
  correctsNumber: number | null;
  summary: string;
}
export interface ReportDetailDto extends ReportRowDto {
  sections: ReportSections;
  figures: ReportFiguresDto;
}
export interface ReportsDto {
  rows: ReportRowDto[];
  /** What the next report would start with (number and first day). */
  next: { number: number; periodFrom: string };
}

/** The status the figures suggest. */
export function computeReportStatus(gap: number, lateShare: number, t: ReportThresholds = DEFAULT_REPORT_THRESHOLDS): ReportStatus {
  if (gap <= t.onTrackGap && lateShare <= t.onTrackLate) return 'on_track';
  if (gap <= t.atRiskGap && lateShare <= t.atRiskLate) return 'at_risk';
  return 'off_track';
}

/** The kinds of detailed report: one table each, read live (not frozen like a status report). */
export const DETAIL_REPORT_TYPES = ['status', 'risks', 'payments', 'costs'] as const;
export type DetailReportType = (typeof DETAIL_REPORT_TYPES)[number];

export const detailReportQuerySchema = z.strictObject({ type: z.enum(DETAIL_REPORT_TYPES) });

export type DetailCell = string | number | null;

/** A detailed report: its column ids (the screen names them), the rows by column id, and a totals row where a sum makes sense. */
export interface DetailedReportDto {
  type: DetailReportType;
  columns: string[];
  rows: Record<string, DetailCell>[];
  totals: Record<string, DetailCell> | null;
}

/** The most columns, rows and characters of a cell the print route takes. */
export const MAX_PRINT_COLUMNS = 30;
export const MAX_PRINT_ROWS = 5000;
const cell = z.string().max(500);
/** A table as the screen shows it (named columns, formatted cells) to be drawn as a PDF or filed under «Periodic reports». */
export const reportPrintSchema = z.strictObject({
  title: z.string().trim().min(1).max(200),
  lang: z.enum(['ar', 'en']).default('ar'),
  headers: z.array(cell).min(1).max(MAX_PRINT_COLUMNS),
  rows: z.array(z.array(cell).max(MAX_PRINT_COLUMNS)).max(MAX_PRINT_ROWS),
  totals: z.array(cell).max(MAX_PRINT_COLUMNS).nullable().default(null),
});
export type ReportPrintInput = z.infer<typeof reportPrintSchema>;
