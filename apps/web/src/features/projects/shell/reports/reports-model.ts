import { MIN_REPORT_SUMMARY, REPORT_LOCKED_SECTIONS, REPORT_OPTIONAL_SECTIONS, type ReportDetailDto, type ReportDraftInput, type ReportStatus } from '@arweqah-platform/shared';

export const STATUS_TONE: Record<ReportStatus, 'success' | 'warning' | 'danger'> = { on_track: 'success', at_risk: 'warning', off_track: 'danger' };

/** The team key of a reports action. */
export const reportKey = (action: string): string => `projects.reports.${action}`;

/** The sections a comment can sit under: the locked ones and those the report switched on. */
export const commentSections = (on: readonly string[]): string[] => [...REPORT_LOCKED_SECTIONS, ...REPORT_OPTIONAL_SECTIONS.filter((s) => on.includes(s))];

export const summaryReady = (summary: string): boolean => summary.trim().length >= MIN_REPORT_SUMMARY;

export const draftOf = (r: ReportDetailDto): ReportDraftInput => ({ periodFrom: r.periodFrom, periodTo: r.periodTo, declaredStatus: r.declaredStatus, summary: r.summary, sharedWithOwner: r.sharedWithOwner, sections: r.sections });
