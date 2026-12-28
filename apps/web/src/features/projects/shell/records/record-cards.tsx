import type { RecordRowDto } from '@arweqah-platform/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { personName } from '../targets/targets-model';
import { StateBadge, TypeBadge } from './record-badges';

/** A record as a card (the «cards» view of the list). */
export function RecordCard({ row, footer }: { row: RecordRowDto; footer?: ReactNode }) {
  const { t, i18n } = useTranslation('projects');
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2"><b>{row.title}</b><TypeBadge type={row.type} /></div>
      <StateBadge row={row} />
      <p className="text-xs text-muted">{personName(row.owner, i18n.language) || t('records.noOwner')} · <span dir="ltr">{row.recordedOn}</span></p>
      {footer}
    </div>
  );
}
