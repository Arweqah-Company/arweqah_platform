import type { PortalPlanRowDto } from '@arweqah-platform/shared';
import { GanttChart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/shared/ui';
import { monthsOf, positionOf, rangeOf } from './plan-view';

const BAR = { not_started: 'fill-neutral-500', in_progress: 'fill-petrol-800', done: 'fill-green-800', late: 'fill-danger-700' } as const;
const ROW = 32;
const PAD = ['ps-3', 'ps-6', 'ps-9', 'ps-12'];

/** One row's mark on the time scale: a diamond for a milestone, otherwise a bar with its progress filled. */
function Mark({ row, from, to, y }: { row: PortalPlanRowDto; from: string; to: string; y: number }) {
  const start = positionOf(row.start ?? row.end ?? from, from, to);
  const end = positionOf(row.end ?? row.start ?? to, from, to);
  const tone = BAR[row.status ?? 'not_started'];
  if (row.milestone) return <svg x={`${end}%`} y={y + 7} overflow="visible"><polygon points="0,0 9,9 0,18 -9,9" className={tone}><title>{row.name}</title></polygon></svg>;
  const width = Math.max(end - start, 0.6);
  return (
    <g>
      <rect x={`${start}%`} y={y + 8} width={`${width}%`} height={16} rx={4} className={`${tone} opacity-30`} />
      <rect x={`${start}%`} y={y + 8} width={`${(width * row.progress) / 100}%`} height={16} rx={4} className={tone} />
    </g>
  );
}

/** The plan as a read-only time chart: a ruler of months (numbers, never names), a bar per row with its progress, and a line for today. Time runs left to right in both languages. */
export function PortalPlanTimeline({ rows, today }: { rows: PortalPlanRowDto[]; today: string }) {
  const { t } = useTranslation('owner-portal');
  const range = rangeOf(rows);
  if (!range || rows.length === 0) return <EmptyState icon={GanttChart} title={t('plan.timeline.none')} />;
  const { from, to } = range;
  const months = monthsOf(from, to);
  const height = rows.length * ROW;
  const todayAt = today >= from && today <= to ? positionOf(today, from, to) : null;
  return (
    <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white" role="region" tabIndex={0} aria-label={t('plan.timeline.label')}>
      <div className="flex min-w-[40rem]">
        <ol className="w-56 shrink-0 border-e border-neutral-200 text-sm">
          <li className="h-8 border-b border-neutral-200 bg-neutral-50 px-3 text-xs leading-8 text-muted">{t('plan.name')}</li>
          {rows.map((r) => <li key={r.id} className={`h-8 truncate pe-3 leading-8 ${PAD[Math.min(3, Math.max(0, r.level - 1))]}`} title={r.name}><bdi dir="ltr" className="me-2 text-xs text-muted">{r.wbs}</bdi><span className={r.leaf ? '' : 'font-bold'}>{r.name}</span></li>)}
        </ol>
        <div dir="ltr" className="relative min-w-0 flex-1">
          <svg width="100%" height={ROW} aria-hidden className="block border-b border-neutral-200 bg-neutral-50">
            {months.map((m) => <text key={m} x={`${positionOf(m, from, to)}%`} dx={4} y={20} className="fill-muted text-xs">{m.slice(0, 7)}</text>)}
          </svg>
          <svg width="100%" height={height} role="img" aria-label={t('plan.timeline.label')}>
            {rows.map((r, i) => <rect key={r.id} x={0} y={i * ROW} width="100%" height={ROW} className={i % 2 ? 'fill-neutral-50/60' : 'fill-white'} />)}
            {months.map((m) => <line key={m} x1={`${positionOf(m, from, to)}%`} x2={`${positionOf(m, from, to)}%`} y1={0} y2={height} className="stroke-neutral-200" />)}
            {rows.map((r, i) => <Mark key={r.id} row={r} from={from} to={to} y={i * ROW} />)}
            {todayAt !== null && <line x1={`${todayAt}%`} x2={`${todayAt}%`} y1={0} y2={height} className="stroke-orange-700" strokeWidth={2} strokeDasharray="4 3"><title>{`${t('plan.timeline.today')} ${today}`}</title></line>}
          </svg>
        </div>
      </div>
    </div>
  );
}
