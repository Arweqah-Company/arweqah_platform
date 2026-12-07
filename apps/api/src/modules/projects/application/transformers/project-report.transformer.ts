import type { ReportDetailDto, ReportFiguresDto, ReportRowDto } from '@arweqah-platform/shared';
import type { ReportView } from '../../domain/types/project-report.types';

export function toReportRow(r: ReportView, correctsNumber: number | null): ReportRowDto {
  return { id: r.id, number: r.number, periodFrom: r.periodFrom, periodTo: r.periodTo, declaredStatus: r.declaredStatus, state: r.state, sharedWithOwner: r.sharedWithOwner, issuedAt: r.issuedAt ? r.issuedAt.toISOString() : null, correctsNumber, summary: r.summary };
}

/** The detail: an issued report shows the figures it was issued with, a draft the live ones. */
export function toReportDetail(r: ReportView, correctsNumber: number | null, live: ReportFiguresDto): ReportDetailDto {
  return { ...toReportRow(r, correctsNumber), sections: r.sections, figures: r.snapshot ?? live };
}
