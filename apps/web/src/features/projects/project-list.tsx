import { PROJECT_HEALTH, PROJECT_STAGES, type ProjectDto, type ProjectOptionsDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, type Column, type FilterField } from '@/shared/ui';

export const HEALTH_TONE = { on_track: 'success', at_risk: 'warning', off_track: 'danger' } as const;

const pick = (lang: string, p: { nameAr: string; nameEn: string } | null | undefined) => (p ? (lang === 'ar' ? p.nameAr : p.nameEn) || p.nameAr : '—');

/** The name of a stage in the language of the screen. */
export function useStageLabel(): (n: number) => string {
  const { i18n } = useTranslation();
  return (n) => PROJECT_STAGES.find((s) => s.number === n)?.[i18n.language === 'ar' ? 'ar' : 'en'] ?? String(n);
}

/** Every filter of the list; they all go to the API. */
export function useProjectFilterFields(options: ProjectOptionsDto | undefined): FilterField[] {
  const { t, i18n } = useTranslation('projects');
  const stage = useStageLabel();
  return [
    { id: 'portfolioId', label: t('portfolio'), type: 'select', options: (options?.portfolios ?? []).map((p) => ({ value: p.id, label: pick(i18n.language, p) })) },
    { id: 'stage', label: t('stage'), type: 'select', options: PROJECT_STAGES.map((s) => ({ value: String(s.number), label: stage(s.number) })) },
    { id: 'health', label: t('health'), type: 'select', options: PROJECT_HEALTH.map((h) => ({ value: h, label: t(`healthOf.${h}`) })) },
    { id: 'managerId', label: t('manager'), type: 'select', options: (options?.managers ?? []).map((m) => ({ value: m.userId, label: pick(i18n.language, m) })) },
    { id: 'clientId', label: t('client'), type: 'select', options: (options?.clients ?? []).map((c) => ({ value: c.id, label: c.name })) },
    { id: 'startFrom', label: t('startFrom'), type: 'date' },
    { id: 'startTo', label: t('startTo'), type: 'date' },
  ];
}

/** The query the API receives: the search and the filters. */
export const projectQuery = (term: string, filters: Record<string, string | undefined>) => ({ q: term || undefined, ...filters });

export function useProjectColumns(): { columns: Column<ProjectDto>[]; exportColumns: ExportColumn<ProjectDto>[] } {
  const { t, i18n } = useTranslation('projects');
  const stage = useStageLabel();
  const lang = i18n.language;
  const percent = (p: ProjectDto) => `${formatNumber(p.progress)}% / ${formatNumber(p.planned)}%`;
  return {
    columns: [
      { id: 'name', header: t('name'), cell: (p) => <span className="font-medium">{p.name}</span> },
      { id: 'code', header: t('code'), cell: (p) => <span dir="ltr" className="text-muted">{p.zohoCode ?? '—'}</span> },
      { id: 'client', header: t('client'), cell: (p) => <span className="text-muted">{p.client?.name ?? '—'}</span> },
      { id: 'portfolio', header: t('portfolio'), cell: (p) => <span className="text-muted">{pick(lang, p.portfolio)}</span> },
      { id: 'manager', header: t('manager'), cell: (p) => <span className="text-muted">{pick(lang, p.manager)}</span> },
      { id: 'stage', header: t('stage'), cell: (p) => stage(p.stage) },
      { id: 'progress', header: t('progress'), cell: (p) => <span dir="ltr">{percent(p)}</span> },
      { id: 'health', header: t('health'), cell: (p) => <Badge tone={HEALTH_TONE[p.health]}>{t(`healthOf.${p.health}`)}</Badge> },
    ],
    exportColumns: [
      { id: 'name', header: t('name'), value: (p) => p.name },
      { id: 'code', header: t('code'), value: (p) => p.zohoCode ?? '' },
      { id: 'client', header: t('client'), value: (p) => p.client?.name ?? '' },
      { id: 'portfolio', header: t('portfolio'), value: (p) => pick(lang, p.portfolio) },
      { id: 'manager', header: t('manager'), value: (p) => pick(lang, p.manager) },
      { id: 'start', header: t('start'), value: (p) => p.startDate ?? '' },
      { id: 'end', header: t('end'), value: (p) => p.endDate ?? '' },
      { id: 'stage', header: t('stage'), value: (p) => stage(p.stage) },
      { id: 'progress', header: t('progress'), value: percent },
      { id: 'health', header: t('health'), value: (p) => t(`healthOf.${p.health}`) },
    ],
  };
}
