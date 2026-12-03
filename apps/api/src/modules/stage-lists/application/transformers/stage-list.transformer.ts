import type { StageListDto } from '@arweqah-platform/shared';
import type { StageItemView } from '../../domain/types/stage-list.types';

export const toStageListDto = (item: StageItemView, documentNames: Map<string, string>): StageListDto => ({
  id: item.id,
  stage: item.stage,
  name: item.name,
  linkKind: item.linkKind,
  linkRef: item.linkRef,
  documentName: item.linkKind === 'document' && item.linkRef ? (documentNames.get(item.linkRef) ?? null) : null,
});
