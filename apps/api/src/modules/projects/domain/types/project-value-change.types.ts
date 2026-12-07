import type { ChangeStatus, ValueKind } from '@arweqah-platform/shared';

export interface ItemValueView {
  kind: ValueKind;
  recordId: string | null;
  newValue: string;
  executedAt: string | null;
  executedBy: string | null;
  appliedValue: string | null;
}

export interface ChangeItemView {
  id: string;
  changeId: string;
  title: string;
  values: ItemValueView[];
}

/** An item with the request it belongs to, to check the project and the status before it is used as a reason. */
export interface ChangeItemOwner extends ChangeItemView {
  projectId: string;
  changeStatus: ChangeStatus;
  changeSeq: number;
}

export interface ValueChangeWrite {
  projectId: string;
  kind: ValueKind;
  recordId: string | null;
  recordName: string | null;
  before: string;
  after: string;
  reason: 'change_item' | 'entry_correction';
  itemId: string | null;
  note: string | null;
  fileId: string | null;
  changedBy: string;
}

export interface ValueChangeRow extends ValueChangeWrite {
  id: string;
  createdAt: Date;
  changeSeq: number | null;
  itemTitle: string | null;
}

/** One agreed value that is being saved: what it was, what it becomes, and what it is called. */
export interface ValueEdit {
  kind: ValueKind;
  recordId: string | null;
  recordName: string | null;
  before: string;
  after: string;
}
