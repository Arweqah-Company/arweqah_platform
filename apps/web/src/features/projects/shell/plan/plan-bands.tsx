import { PLAN_TONES, workCalendar, type PlanTone, type PlanToneNames, type PlanDto, type PlanRowDto, type Float } from '@arweqah-platform/shared';
import { Info, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Alert, Button } from '@/shared/ui';
import { BaselineActions } from './baseline-bar';
import { TONE_STYLE, toneLabel } from './plan-tones';
import type { PlanStats } from './plan-view';

/** Working days: «يوم عمل», «يوما عمل», «3 أيام عمل», «12 يوم عمل». */
export function WorkDays({ n }: { n: number }) {
  const { t } = useTranslation('projects');
  return <>{t('plan.band.workDays', { count: n })}</>;
}

/** The first activity that is not done and whose float is below zero against its binding date. */
export function negativeFloat(rows: PlanRowDto[], floats: ReadonlyMap<string, Float>): { row: PlanRowDto; behind: number } | null {
  for (const row of rows) {
    const f = floats.get(row.id);
    if (row.leaf && row.bindingDate && f?.critical && f.float < 0) return { row, behind: -f.float };
  }
  return null;
}

/** «Negative float: <activity> passes its binding date <date> by N working days», with a button that takes you to the row. */
export function NegativeFloatAlert({ rows, floats, onGo }: { rows: PlanRowDto[]; floats: ReadonlyMap<string, Float>; onGo: (id: string) => void }) {
  const { t } = useTranslation('projects');
  const found = negativeFloat(rows, floats);
  if (!found) return null;
  return (
    <Alert tone="warning">
      <div className="flex flex-wrap items-center gap-3">
        <span>{t('plan.band.negative', { name: found.row.name })} <span dir="ltr">{formatDate(found.row.bindingDate as string)}</span> {t('plan.band.by')} <WorkDays n={found.behind} /></span>
        <span className="grow" />
        <Button size="sm" variant="secondary" onClick={() => onGo(found.row.id)}>{t('plan.band.go')}</Button>
      </div>
    </Alert>
  );
}

/** «Project end <date> (±N working days from the baseline) · critical activities N · project start <date>». */
export function StatusBand({ plan, stats, critical }: { plan: PlanDto; stats: PlanStats; critical: number }) {
  const { t } = useTranslation('projects');
  const cal = workCalendar(plan.calendar);
  const diff = stats.planEnd && stats.baselineEnd ? cal.after(stats.planEnd) - cal.after(stats.baselineEnd) : null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-sm">
      <span>{t('plan.band.end')} <b dir="ltr">{stats.planEnd ? formatDate(stats.planEnd) : '—'}</b>{diff !== null && <span className="text-muted"> ({diff > 0 ? '+' : diff < 0 ? '−' : ''}{formatNumber(Math.abs(diff))} {t('plan.band.fromBaseline')})</span>}</span>
      <span>· {t('plan.band.critical')} <b>{formatNumber(critical)}</b></span>
      <span>· {t('plan.band.start')} <b dir="ltr">{plan.projectStart ? formatDate(plan.projectStart) : '—'}</b></span>
    </div>
  );
}

/** «Baseline: <what the cycle is in>» with the step that follows; locked states show the padlock. Hidden while no baseline was ever set. */
export function BaselineBand({ projectId, plan, canSave }: { projectId: string; plan: PlanDto; canSave: boolean }) {
  const { t } = useTranslation('projects');
  if (plan.baselineState === 'none') return null;
  const locked = plan.baselineState === 'submitted' || plan.baselineState === 'approved';
  const text = t(`plan.band.baseline.${plan.baselineState}`, { reason: plan.baselineReason ?? '', date: plan.baselineAt ? formatDate(plan.baselineAt) : '' });
  const Icon = locked ? Lock : Info;
  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-2.5 text-sm ${locked ? 'border-yellow-300 bg-yellow-50' : 'border-neutral-200 bg-white'}`}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span><b>{t('plan.band.baselineLabel')}</b> {text}</span>
      <span className="grow" />
      <BaselineActions projectId={projectId} state={plan.baselineState} canSave={canSave} bare />
    </div>
  );
}

const LEGEND: { id: string; swatch: string }[] = [
  { id: 'progress', swatch: 'bg-petrol-800' }, { id: 'done', swatch: 'bg-green-400' }, { id: 'late', swatch: 'bg-danger-700' }, { id: 'critical', swatch: 'border-2 border-danger-700' },
  { id: 'baseline', swatch: 'bg-neutral-500' }, { id: 'milestone', swatch: 'rotate-45 bg-orange-500' }, { id: 'binding', swatch: 'bg-orange-500' }, { id: 'float', swatch: 'bg-neutral-500' }, { id: 'today', swatch: 'bg-orange-500' }, { id: 'holiday', swatch: 'bg-neutral-200' },
];

/** The colours in use on the rows, each with the name the project gave it (or the standard one), for the key under the chart. */
export function usedTones(rows: { tone: PlanTone | null }[], names: PlanToneNames, standard: (tone: PlanTone) => string): { tone: PlanTone; label: string }[] {
  return PLAN_TONES.filter((tone) => rows.some((r) => r.tone === tone)).map((tone) => ({ tone, label: toneLabel(tone, names, standard) }));
}

/** The key to what the chart's marks mean; with plan colours it also names the colours in use. */
export function PlanLegend({ tones = [] }: { tones?: { tone: PlanTone; label: string }[] }) {
  const { t } = useTranslation('projects');
  return (
    <ul aria-label={t('plan.band.legend.label')} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      {tones.map((x) => <li key={x.tone} className="flex items-center gap-1.5"><i aria-hidden className={`inline-block h-2.5 w-4 rounded-sm ${TONE_STYLE[x.tone].swatch}`} />{x.label}</li>)}
      {LEGEND.map((x) => <li key={x.id} className="flex items-center gap-1.5"><i aria-hidden className={`inline-block h-2.5 w-4 rounded-sm ${x.swatch}`} />{t(`plan.band.legend.${x.id}`)}</li>)}
    </ul>
  );
}
