import type { StageLinkKind } from '@arweqah-platform/shared';

export interface StageItemView {
  id: string;
  stage: number;
  name: string;
  linkKind: StageLinkKind;
  linkRef: string | null;
}

export interface StageItemWrite {
  stage: number;
  name: string;
  linkKind: StageLinkKind;
  linkRef: string | null;
}
