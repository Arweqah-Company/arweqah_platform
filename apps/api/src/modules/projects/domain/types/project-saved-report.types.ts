import type { ReportDefinition } from '@arweqah-platform/shared';

export interface SavedReportView {
  id: string;
  projectId: string;
  name: string;
  definition: ReportDefinition;
  shared: boolean;
  createdBy: string | null;
  updatedAt: Date;
}

export type SavedReportWrite = Pick<SavedReportView, 'name' | 'definition' | 'shared'>;
