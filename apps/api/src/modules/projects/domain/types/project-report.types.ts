import type { ReportFiguresDto, ReportSections, ReportSettingsDto, ReportState, ReportStatus } from '@arweqah-platform/shared';

export interface ReportView {
  id: string;
  projectId: string;
  number: number;
  periodFrom: string;
  periodTo: string;
  declaredStatus: ReportStatus;
  summary: string;
  state: ReportState;
  sharedWithOwner: boolean;
  sections: ReportSections;
  snapshot: ReportFiguresDto | null;
  issuedAt: Date | null;
  issuedBy: string | null;
  correctsReportId: string | null;
}

export type ReportWrite = Pick<ReportView, 'periodFrom' | 'periodTo' | 'declaredStatus' | 'summary' | 'sharedWithOwner' | 'sections'> & { createdBy: string; correctsReportId?: string | null };
export type ReportPatch = Partial<Pick<ReportView, 'periodFrom' | 'periodTo' | 'declaredStatus' | 'summary' | 'sharedWithOwner' | 'sections' | 'state' | 'snapshot' | 'issuedAt' | 'issuedBy'>>;

export type ReportSettingsView = ReportSettingsDto;
