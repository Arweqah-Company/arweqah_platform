import { STAGE_LIST_CONDITIONS, type ProjectStageItemDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';

/** The line under an item: «Uploaded file: <document>», the condition's name, or «No link»; a skipped one says «Skipped» and its reason. */
export function useStageLine(): (item: ProjectStageItemDto) => string {
  const { t, i18n } = useTranslation('projects');
  return (item) => {
    if (item.state === 'skipped') return t('stages.skippedLine', { reason: item.skipReason ? `: ${item.skipReason}` : '' });
    if (item.linkKind === 'document') return t('stages.documentLine', { name: item.documentName ?? item.linkRef ?? '—' });
    const condition = STAGE_LIST_CONDITIONS.find((c) => c.key === item.linkRef);
    if (item.linkKind === 'condition' && condition) return i18n.language === 'ar' ? condition.ar : condition.en;
    return t('stages.noLink');
  };
}

/** Where an item's «Go» button leads: the tab that holds what the item links to. */
export function stageLinkTab(item: ProjectStageItemDto): string {
  if (item.linkKind === 'document') return 'files';
  const byCondition: Record<string, string> = { contract: 'payments', team: 'settings?tab=team', plan: 'plan', budget: 'costs', pays: 'payments', report: 'reports', costs: 'costs', folders: 'files' };
  return byCondition[item.linkRef ?? ''] ?? 'settings';
}
