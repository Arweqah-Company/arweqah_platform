import { spanDays, type Float, type PlanRowDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { barFill, isHighlighted, type GanttColorBy, type GanttHighlight } from './gantt-options';
import type { Timeline } from './gantt-scale';

export const ROW_H = 40;
export const HEAD_H = 56;
const BAR_H = 18;

export interface GanttChartProps {
  rows: PlanRowDto[];
  timeline: Timeline;
  today: string;
  me: string;
  colorBy: GanttColorBy;
  highlight: GanttHighlight;
  showCritical: boolean;
  showBaseline: boolean;
  dataDate: string | null;
  floats: ReadonlyMap<string, Float>;
  /** The ids of parents that have a critical activity under them. */
  criticalParents: ReadonlySet<string>;
}

const stageIndex = (rows: PlanRowDto[]): number[] => {
  let stage = -1;
  return rows.map((r) => (r.level === 0 ? (stage += 1) : Math.max(0, stage)));
};

/** Where an arrow of a link leaves the predecessor and arrives at the successor: FS end → start, SS start → start, FF end → end, SF start → end. */
function anchors(type: string, pred: { x1: number; x2: number }, succ: { x1: number; x2: number }): { from: number; to: number } {
  return { from: type === 'FS' || type === 'FF' ? pred.x2 : pred.x1, to: type === 'FS' || type === 'SS' ? succ.x1 : succ.x2 };
}

function Arrows({ rows, timeline, floats, showCritical }: Pick<GanttChartProps, 'rows' | 'timeline' | 'floats' | 'showCritical'>) {
  const at = new Map(rows.map((r, i) => [r.id, i]));
  const span = (r: PlanRowDto) => ({ x1: timeline.x(r.start as string), x2: timeline.x(r.end as string) + timeline.perDay });
  return (
    <g fill="none" strokeWidth={1.2}>
      {rows.flatMap((row, i) => row.dependencies.flatMap((d) => {
        const j = at.get(d.predecessorId);
        const pred = j === undefined ? null : (rows[j] as PlanRowDto);
        if (!pred?.start || !pred.end || !row.start || !row.end) return [];
        const { from, to } = anchors(d.type, span(pred), span(row));
        const y1 = (j as number) * ROW_H + ROW_H / 2;
        const y2 = i * ROW_H + ROW_H / 2;
        const out = d.type === 'FS' || d.type === 'FF' ? from + 8 : from - 8;
        const into = d.type === 'FS' || d.type === 'SS' ? to - 8 : to + 8;
        const hot = showCritical && floats.get(row.id)?.critical && floats.get(pred.id)?.critical;
        const mid = (y1 + y2) / 2;
        return [<path key={`${pred.id}-${row.id}`} d={`M${from},${y1} H${out} V${mid} H${into} V${y2} H${to}`} className={hot ? 'stroke-danger-700' : row.conflict ? 'stroke-orange-500' : 'stroke-neutral-700'} markerEnd="url(#gantt-arrow)" />];
      }))}
    </g>
  );
}

function Bar({ row, index, props, fill }: { row: PlanRowDto; index: number; props: GanttChartProps; fill: string }) {
  const { t } = useTranslation('projects');
  const { timeline } = props;
  const x = timeline.x(row.start as string);
  const w = Math.max(timeline.perDay, (row.days || 1) * timeline.perDay);
  const y = index * ROW_H + (ROW_H - BAR_H) / 2;
  const float = props.floats.get(row.id);
  const critical = props.showCritical && (float?.critical || props.criticalParents.has(row.id));
  const tone = critical ? 'fill-danger-700' : fill;
  const label = `${row.wbs} · ${row.name}`;
  if (row.milestone) return <rect x={x + timeline.perDay / 2 - 8} y={y + 1} width={16} height={16} transform={`rotate(45 ${x + timeline.perDay / 2} ${y + 9})`} className={critical ? 'fill-danger-700' : 'fill-orange-500'}><title>{label}</title></rect>;
  if (!row.leaf) return <g><title>{label}</title><rect x={x} y={y + 5} width={w} height={8} rx={2} className={critical ? 'fill-danger-700' : 'fill-ink-800'} /><path d={`M${x},${y + 13} v6 l5,-6 Z M${x + w},${y + 13} v6 l-5,-6 Z`} className={critical ? 'fill-danger-700' : 'fill-ink-800'} /></g>;
  return (
    <g>
      <title>{`${label} · ${row.start} → ${row.end}${float ? ` · ${t('plan.gantt.float', { n: float.float })}` : ''}`}</title>
      {props.showBaseline && row.baselineStart && row.baselineEnd && <rect x={timeline.x(row.baselineStart)} y={y + BAR_H + 2} width={Math.max(timeline.perDay, (spanDays(row.baselineStart, row.baselineEnd)) * timeline.perDay)} height={4} rx={2} className="fill-neutral-500" />}
      <rect x={x} y={y} width={w} height={BAR_H} rx={4} className={`${tone} opacity-40`} />
      <rect x={x} y={y} width={(w * row.progress) / 100} height={BAR_H} rx={4} className={tone} />
      {w > 70 && <text x={x + 6} y={y + 13} className="fill-white text-[11px] font-semibold" pointerEvents="none">{row.name}</text>}
    </g>
  );
}

/** The time chart of the plan in SVG: month and day bands, a band behind each row, the today line, a bar for each activity with its progress inside, a bracket for each parent, a diamond for each milestone, and an arrow for each dependency. The critical ones turn red when asked, and a highlight fades the rest. Time runs left to right in both languages. */
export function GanttChart(props: GanttChartProps) {
  const { t } = useTranslation('projects');
  const { rows, timeline, today } = props;
  const stages = stageIndex(rows);
  const assignees = [...new Set(rows.flatMap((r) => (r.assignee ? [r.assignee.userId] : [])))];
  const weekEnd = new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  const height = HEAD_H + rows.length * ROW_H;
  return (
    <svg role="img" aria-label={t('plan.gantt.label')} width={timeline.width} height={height} className="block shrink-0 bg-white text-fg">
      <defs><marker id="gantt-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" className="fill-neutral-700" /></marker></defs>
      <g>
        {timeline.top.map((x) => <g key={`t${x.x}`}><rect x={x.x} y={0} width={x.width} height={HEAD_H / 2} className="fill-neutral-50 stroke-neutral-200" /><text x={x.x + 6} y={19} className="fill-muted text-[11px] font-semibold">{x.label}</text></g>)}
        {timeline.bottom.map((x) => <g key={`b${x.x}`}><rect x={x.x} y={HEAD_H / 2} width={x.width} height={HEAD_H / 2} className="fill-neutral-50 stroke-neutral-200" />{x.width >= 12 && <text x={x.x + x.width / 2} y={HEAD_H - 10} textAnchor="middle" className="fill-muted text-[10px]">{x.label}</text>}</g>)}
      </g>
      <g transform={`translate(0 ${HEAD_H})`}>
        {rows.map((row, i) => <rect key={row.id} x={0} y={i * ROW_H} width={timeline.width} height={ROW_H} className={`${row.leaf ? 'fill-white' : 'fill-neutral-50'} stroke-neutral-200`} />)}
        <line x1={timeline.x(today)} x2={timeline.x(today)} y1={0} y2={rows.length * ROW_H} className="stroke-orange-500" strokeWidth={1.5} strokeDasharray="4 3" />
        {props.dataDate && <line x1={timeline.x(props.dataDate) + timeline.perDay} x2={timeline.x(props.dataDate) + timeline.perDay} y1={0} y2={rows.length * ROW_H} className="stroke-link" strokeWidth={1.5}><title>{t('plan.gantt.dataDate')}</title></line>}
        <Arrows rows={rows} timeline={timeline} floats={props.floats} showCritical={props.showCritical} />
        {rows.map((row, i) => {
          if (!row.start || !row.end) return null;
          const fade = !isHighlighted(row, props.highlight, { me: props.me, today, weekEnd, float: props.floats.get(row.id)?.float ?? null });
          return <g key={row.id} className={fade ? 'opacity-25' : ''}><Bar row={row} index={i} props={props} fill={barFill(row, props.colorBy, { assignees, stage: stages[i] as number })} /></g>;
        })}
      </g>
    </svg>
  );
}
