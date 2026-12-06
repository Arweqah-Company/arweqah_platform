import type { TargetRowDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatNumber } from '@/shared/lib/format-number';
import type { Column } from '@/shared/ui';
import { Achieved, KindBadge } from './target-badges';
import { personName } from './targets-model';

/** The columns of the list and of its export file. */
export function useTargetColumns(): { columns: Column<TargetRowDto>[]; exportColumns: ExportColumn<TargetRowDto>[] } {
  const { t, i18n } = useTranslation('projects');
  const owner = (r: TargetRowDto) => personName(r.owner, i18n.language);
  return {
    columns: [
      { id: 'name', header: t('targets.name'), cell: (r) => <span className="flex flex-col"><b>{r.name}</b><span className="text-xs text-muted">{r.indicator}</span></span> },
      { id: 'kind', header: t('targets.kindColumn'), cell: (r) => <KindBadge kind={r.kind} /> },
      { id: 'owner', header: t('targets.owner'), cell: (r) => owner(r) || '—' },
      { id: 'achieved', header: t('targets.achieved'), cell: (r) => <Achieved achieved={r.achieved} target={r.targetValue} unit={r.unit} percent={r.percent} /> },
      { id: 'works', header: t('targets.works'), cell: (r) => <span dir="ltr">{formatNumber(r.worksCount)}</span> },
    ],
    exportColumns: [
      { id: 'name', header: t('targets.name'), value: (r) => r.name },
      { id: 'kind', header: t('targets.kindColumn'), value: (r) => t(`targets.kind.${r.kind}`) },
      { id: 'indicator', header: t('targets.indicator'), value: (r) => r.indicator },
      { id: 'unit', header: t('targets.unit'), value: (r) => r.unit },
      { id: 'owner', header: t('targets.owner'), value: owner },
      { id: 'target', header: t('targets.targetValue'), value: (r) => String(r.targetValue) },
      { id: 'achieved', header: t('targets.achieved'), value: (r) => String(r.achieved) },
      { id: 'percent', header: t('targets.percent'), value: (r) => `${r.percent}%` },
      { id: 'works', header: t('targets.works'), value: (r) => String(r.worksCount) },
    ],
  };
}
