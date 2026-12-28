import type { TargetRowDto } from '@arweqah-platform/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Achieved, KindBadge } from './target-badges';
import { personName } from './targets-model';

/** A target as a card (the «cards» view of the list). */
export function TargetCards({ row, footer }: { row: TargetRowDto; footer?: ReactNode }) {
  const { t, i18n } = useTranslation('projects');
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2"><b>{row.name}</b><KindBadge kind={row.kind} /></div>
      <p className="text-xs text-muted">{row.indicator}</p>
      <Achieved achieved={row.achieved} target={row.targetValue} unit={row.unit} percent={row.percent} />
      <p className="text-xs text-muted">{personName(row.owner, i18n.language) || t('targets.noOwner')} · {t('targets.worksCount', { count: row.worksCount })}</p>
      {footer}
    </div>
  );
}
