import type { ChangeStatus } from '@arweqah-platform/shared';

export interface ChangeView {
  id: string;
  projectId: string;
  seq: number;
  title: string;
  requestedOn: string;
  valueImpact: number;
  durationImpact: number;
  assessment: string;
  description: string;
  status: ChangeStatus;
  deliverableIds: string[];
  createdBy: string | null;
  decidedAt: Date | null;
  addendumFileId: string | null;
}

export interface ChangeWrite {
  title: string;
  requestedOn: string;
  valueImpact: number;
  durationImpact: number;
  assessment: string;
  description: string;
  status: ChangeStatus;
  createdBy: string;
}

export type ChangePatch = Partial<Omit<ChangeWrite, 'createdBy'>> & { decidedBy?: string | null; decidedAt?: Date | null; addendumFileId?: string | null };
