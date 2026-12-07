import type { ReportRowDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';
import { formatDate } from '@/shared/lib/format-date';
import { StatusBadge } from './report-columns';

/** A report as a card (the «cards» view of the list). */
export function ReportCard({ row }: { row: ReportRowDto }) {
  const { t } = useTranslation('projects');
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2"><b>{t('reports.title', { n: row.number })}</b><StatusBadge status={row.declaredStatus} /></div>
      <p className="text-xs text-muted" dir="ltr">{formatDate(row.periodFrom)} ← {formatDate(row.periodTo)}</p>
      <p className="line-clamp-2 text-sm">{row.summary || '—'}</p>
      <span className="flex gap-1"><Badge tone={row.state === 'issued' ? 'success' : 'neutral'}>{t(`reports.state.${row.state}`)}</Badge>{row.sharedWithOwner && <Badge tone="info">{t('reports.sharedBadge')}</Badge>}</span>
    </div>
  );
}
