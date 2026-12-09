import { MIN_REPORT_SUMMARY, REPORT_LOCKED_SECTIONS, REPORT_OPTIONAL_SECTIONS, type ReportDetailDto, type ReportDraftInput, type ReportStatus } from '@arweqah-platform/shared';

export const STATUS_TONE: Record<ReportStatus, 'success' | 'warning' | 'danger'> = { on_track: 'success', at_risk: 'warning', off_track: 'danger' };

/** The team key of a reports action. */
export const reportKey = (action: string): string => `projects.reports.${action}`;

/** The sections a comment can sit under: the locked ones and those the report switched on. */
export const commentSections = (on: readonly string[]): string[] => [...REPORT_LOCKED_SECTIONS, ...REPORT_OPTIONAL_SECTIONS.filter((s) => on.includes(s))];

export const summaryReady = (summary: string): boolean => summary.trim().length >= MIN_REPORT_SUMMARY;

export const draftOf = (r: ReportDetailDto): ReportDraftInput => ({ periodFrom: r.periodFrom, periodTo: r.periodTo, declaredStatus: r.declaredStatus, summary: r.summary, sharedWithOwner: r.sharedWithOwner, sections: r.sections });

/** The table on screen as the print route takes it: the heads, the rows by the same columns, and a totals line (its first cell says «Totals» when there is one). */
export function printTable<R>(title: string, columns: { header: string; value: (row: R) => unknown }[], rows: R[], totals: { label: string; cell: (index: number) => string } | null) {
  return {
    title,
    headers: columns.map((c) => c.header),
    rows: rows.map((r) => columns.map((c) => String(c.value(r) ?? ''))),
    totals: totals ? columns.map((_, i) => (i === 0 ? totals.label : totals.cell(i))) : null,
  };
}
