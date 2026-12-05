import type { StageLinkKind } from '@arweqah-platform/shared';

/** What a stage item links to and what it is called, for one project (a list item or an extra). */
export interface StageItemRef {
  id: string;
  stage: number;
  name: string;
  extra: boolean;
  linkKind: StageLinkKind;
  linkRef: string | null;
  documentName: string | null;
}

/** What the project already has: the document types with at least one file and the conditions that hold. */
export interface StageEvidence {
  documents: ReadonlySet<string>;
  conditions: ReadonlySet<string>;
}

export interface ExtraItemWrite {
  stage: number;
  name: string;
  linkKind: StageLinkKind;
  linkRef: string | null;
}
