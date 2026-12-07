import { REPORT_LOCKED_SECTIONS, type ReportDetailDto, type ReportFiguresDto, type ReportRowDto, type ReportSettingsDto } from '@arweqah-platform/shared';
import { ownerFigures, ownerSectionsOf } from '../../domain/rules/report-owner-copy';
import type { ReportView } from '../../domain/types/project-report.types';

export function toReportRow(r: ReportView, correctsNumber: number | null): ReportRowDto {
  return { id: r.id, number: r.number, periodFrom: r.periodFrom, periodTo: r.periodTo, declaredStatus: r.declaredStatus, state: r.state, sharedWithOwner: r.sharedWithOwner, issuedAt: r.issuedAt ? r.issuedAt.toISOString() : null, correctsNumber, summary: r.summary };
}

/** The detail: an issued report shows the figures it was issued with, a draft the live ones. */
export function toReportDetail(r: ReportView, correctsNumber: number | null, live: ReportFiguresDto): ReportDetailDto {
  return { ...toReportRow(r, correctsNumber), sections: r.sections, figures: r.snapshot ?? live };
}

/** The owner party's copy of a detail: only the sections the report switched on and the project's settings allow (never costs or lessons), their comments, the shared risks, no gap against plan. */
export function toOwnerDetail(detail: ReportDetailDto, settings: Pick<ReportSettingsDto, 'ownerSections'>): ReportDetailDto {
  const on = ownerSectionsOf(detail.sections, settings);
  const visible = (id: string) => (REPORT_LOCKED_SECTIONS as readonly string[]).includes(id) || (on as string[]).includes(id);
  const comments = Object.fromEntries(Object.entries(detail.sections.comments).filter(([id]) => visible(id)));
  return { ...detail, figures: ownerFigures(detail.figures), sections: { on, comments, extra: detail.sections.extra } };
}
