import { CalendarClock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { ProgressBar, StatTile } from '@/shared/ui';
import type { PlanSummary } from './plan-view';

/** The tiles above the plan: overall progress, late / in progress / done, and the next item that ends. */
export function PortalPlanSummary({ summary }: { summary: PlanSummary }) {
  const { t } = useTranslation('owner-portal');
  const { counts, next } = summary;
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={t('plan.summary.title')} role="group">
      <StatTile label={t('plan.summary.progress')} value={`${formatNumber(summary.progress)}%`} hint={<ProgressBar className="w-full" value={summary.progress} label={t('plan.summary.progress')} />} />
      <StatTile label={t('plan.summary.late')} value={formatNumber(counts.late)} tone={counts.late > 0 ? 'attention' : 'neutral'} hint={t('plan.summary.of', { n: formatNumber(summary.total) })} />
      <StatTile label={t('plan.summary.running')} value={formatNumber(counts.in_progress)} hint={t('plan.summary.doneN', { n: formatNumber(counts.done) })} />
      <StatTile label={t('plan.summary.next')} value={next?.end ? formatDate(next.end) : '—'} hint={next ? <span className="inline-flex items-center gap-1"><CalendarClock className="size-3.5" aria-hidden />{next.name}</span> : t('plan.summary.nothing')} />
    </div>
  );
}
