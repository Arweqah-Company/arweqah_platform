import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, ProgressBar, StatTile } from '@/shared/ui';
import type { PlanStats } from './plan-view';

/** The figures bar over the plan: progress, activities, the nearest milestone, and the plan's end against the project's end. */
export function PlanStatsBar({ stats, projectEnd, critical }: { stats: PlanStats; projectEnd: string | null; critical: number }) {
  const { t } = useTranslation('projects');
  const over = stats.overrun;
  return (
    <section aria-label={t('plan.stats.title')} className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
      <StatTile label={t('plan.stats.progress')} value={`${formatNumber(Math.round(stats.progress))}%`} hint={<ProgressBar value={stats.progress} label={t('plan.stats.progress')} className="w-full" />} />
      <StatTile label={t('plan.stats.activities')} value={stats.activities} hint={t('plan.stats.activitiesHint', { done: stats.done, late: stats.late })} />
      <StatTile label={t('plan.stats.critical')} value={critical} hint={t('plan.stats.criticalHint')} />
      <StatTile label={t('plan.stats.milestone')} value={stats.nextMilestone ? formatDate(stats.nextMilestone.end) : '—'} hint={stats.nextMilestone?.name} />
      <StatTile label={t('plan.stats.deviation')} value={`${stats.maxDeviation ? '+' : ''}${formatNumber(stats.maxDeviation)}`} hint={t('plan.stats.deviationUnit')} />
      <div className="rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
        <p className="text-sm text-muted">{t('plan.stats.end')}</p>
        <p dir="ltr" className="mt-2 text-3xl font-bold text-fg">{stats.planEnd ? formatDate(stats.planEnd) : '—'}</p>
        <div className="mt-1 text-xs">
          {over === null ? null : over > 0 ? <Badge tone="danger">{t('plan.stats.over', { end: projectEnd ? formatDate(projectEnd) : '', n: over })}</Badge> : over === 0 ? <Badge tone="success">{t('plan.stats.withProject')}</Badge> : <Badge tone="success">{t('plan.stats.spare', { n: -over })}</Badge>}
        </div>
      </div>
    </section>
  );
}
