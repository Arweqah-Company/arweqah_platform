import type { RecordType } from '@arweqah-platform/shared';

export interface RecordView {
  id: string;
  projectId: string;
  type: RecordType;
  title: string;
  ownerUserId: string | null;
  recordedOn: string;
  status: string | null;
  severity: number | null;
  sharedWithOwner: boolean;
  data: Record<string, unknown>;
  createdAt: Date;
}

export type RecordWrite = Omit<RecordView, 'id' | 'projectId' | 'createdAt'> & { createdBy: string };
export type RecordPatch = Partial<Omit<RecordWrite, 'type' | 'createdBy'>>;

/** The list's narrowing: the kinds the caller may read, and the filters that go to the query. */
export interface RecordFilter {
  types: RecordType[];
  type?: RecordType;
  status?: string;
  ownerUserId?: string;
  search?: string;
}
