import { PROJECT_STAGES, STAGE_LIST_CONDITIONS, STAGE_LINK_KINDS, type StageListDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { matchesText } from '@/shared/lib/text-match';
import { Badge, type Column, type FilterField } from '@/shared/ui';

/** The name of a stage in the language of the screen: «التخطيط». */
export function useStageName(): (n: number) => string {
  const { i18n } = useTranslation();
  return (n) => {
    const stage = PROJECT_STAGES.find((s) => s.number === n);
    return stage ? (i18n.language === 'ar' ? stage.ar : stage.en) : String(n);
  };
}

/** The heading of a stage's card: «2. التخطيط». */
export function useStageHeading(): (n: number) => string {
  const name = useStageName();
  return (n) => `${n + 1}. ${name(n)}`;
}

/** What the item is linked to, as words: the document's name, the condition's text or «no link». */
export function useLinkText(): (item: StageListDto) => string {
  const { t, i18n } = useTranslation('stage-lists');
  return (item) => {
    if (item.linkKind === 'document') return item.documentName ?? item.linkRef ?? '—';
    const condition = STAGE_LIST_CONDITIONS.find((c) => c.key === item.linkRef);
    if (item.linkKind === 'condition' && condition) return i18n.language === 'ar' ? condition.ar : condition.en;
    return t('kind.none');
  };
}

export function useStageFilterFields(): FilterField[] {
  const { t } = useTranslation('stage-lists');
  const stageName = useStageName();
  return [
    { id: 'stage', label: t('stage'), type: 'select', options: PROJECT_STAGES.map((s) => ({ value: String(s.number), label: stageName(s.number) })) },
    { id: 'link', label: t('link'), type: 'select', options: STAGE_LINK_KINDS.map((k) => ({ value: k, label: t(`kind.${k}`) })) },
  ];
}

/** The search (name, stage, link) and the two filters applied to the items the API returned. */
export function narrowItems(items: StageListDto[] | undefined, term: string, filters: { stage?: string; link?: string }, texts: { stageName: (n: number) => string; linkText: (i: StageListDto) => string }): StageListDto[] | undefined {
  return items?.filter((i) => matchesText([i.name, texts.stageName(i.stage), texts.linkText(i)], term) && (!filters.stage || i.stage === Number(filters.stage)) && (!filters.link || i.linkKind === filters.link));
}

export function useStageColumns(): { columns: Column<StageListDto>[]; exportColumns: ExportColumn<StageListDto>[] } {
  const { t } = useTranslation('stage-lists');
  const stageName = useStageName();
  const linkText = useLinkText();
  return {
    columns: [
      { id: 'name', header: t('name'), cell: (i) => <span className="font-medium">{i.name}</span> },
      { id: 'stage', header: t('stage'), cell: (i) => <span className="text-muted">{stageName(i.stage)}</span> },
      { id: 'link', header: t('link'), cell: (i) => (i.linkKind === 'none' ? <span className="text-muted">{t('kind.none')}</span> : <span className="inline-flex flex-wrap items-center gap-2"><Badge tone="info">{t(`kind.${i.linkKind}`)}</Badge><span>{linkText(i)}</span></span>) },
    ],
    exportColumns: [
      { id: 'name', header: t('name'), value: (i) => i.name },
      { id: 'stage', header: t('stage'), value: (i) => stageName(i.stage) },
      { id: 'link', header: t('link'), value: linkText },
    ],
  };
}
