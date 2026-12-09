import type { TargetContribution, TargetKind, TargetSource, TargetWorkStatus } from '@arweqah-platform/shared';

export interface TargetView {
  id: string;
  projectId: string;
  name: string;
  kind: TargetKind;
  indicator: string;
  unit: string;
  targetValue: number;
  source: TargetSource;
  ownerUserId: string | null;
  periodFrom: string | null;
  periodTo: string | null;
  note: string;
  sharedWithOwner: boolean;
}

export type TargetWrite = Omit<TargetView, 'id' | 'projectId'> & { createdBy: string };
export type TargetPatch = Partial<Omit<TargetWrite, 'source' | 'createdBy'>>;

export interface TargetWorkView {
  id: string;
  targetId: string;
  name: string;
  kind: string;
  ownerUserId: string | null;
  dueOn: string | null;
  status: TargetWorkStatus;
  contribution: TargetContribution;
  planned: number;
  achieved: number;
  notes: string;
}

export type TargetWorkWrite = Omit<TargetWorkView, 'id' | 'targetId' | 'achieved'>;

export interface TargetWorkUpdateView {
  id: string;
  workId: string;
  updatedBy: string | null;
  fromValue: number;
  toValue: number;
  note: string;
  at: Date;
}

export interface TargetMeasurementView {
  id: string;
  targetId: string;
  measuredOn: string;
  value: number;
  note: string;
  recordedBy: string | null;
}
