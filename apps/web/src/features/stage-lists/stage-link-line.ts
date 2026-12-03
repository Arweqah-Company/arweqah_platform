import { STAGE_LIST_CONDITIONS, type StageListDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';

/** The line under an item's name on its card: «Uploaded file: <document type>», «Platform condition: <condition>» or «No link». */
export function useLinkLine(): (item: StageListDto) => string {
  const { t, i18n } = useTranslation('stage-lists');
  return (item) => {
    if (item.linkKind === 'document') return t('line.document', { name: item.documentName ?? item.linkRef ?? '—' });
    const condition = STAGE_LIST_CONDITIONS.find((c) => c.key === item.linkRef);
    if (item.linkKind === 'condition' && condition) return t('line.condition', { name: i18n.language === 'ar' ? condition.ar : condition.en });
    return t('kind.none');
  };
}
