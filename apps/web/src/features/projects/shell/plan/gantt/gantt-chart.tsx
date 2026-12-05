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

interface ArrowCtx {
  rows: PlanRowDto[];
  timeline: Timeline;
  floats: ReadonlyMap<string, Float>;
  showCritical: boolean;
}

/** The elbow of one link: out of the predecessor, down or up between the rows, into the successor. */
function linkPath(type: string, x: { from: number; to: number }, y: { from: number; to: number }): string {
  const out = type === 'FS' || type === 'FF' ? x.from + 8 : x.from - 8;
  const into = type === 'FS' || type === 'SS' ? x.to - 8 : x.to + 8;
  return `M${x.from},${y.from} H${out} V${(y.from + y.to) / 2} H${into} V${y.to} H${x.to}`;
}

const tone = (hot: boolean | undefined, conflict: boolean) => (hot ? 'stroke-danger-700' : conflict ? 'stroke-orange-500' : 'stroke-neutral-700');

function Arrows({ rows, timeline, floats, showCritical }: ArrowCtx) {
  const at = new Map(rows.map((r, i) => [r.id, i]));
  const span = (r: PlanRowDto) => ({ x1: timeline.x(r.start as string), x2: timeline.x(r.end as string) + timeline.perDay });
  const mid = (i: number) => i * ROW_H + ROW_H / 2;
  return (
    <g fill="none" strokeWidth={1.2}>
      {rows.flatMap((row, i) => row.dependencies.map((d) => ({ row, i, d, j: at.get(d.predecessorId) })).filter((l) => l.j !== undefined).map(({ row: succ, i: si, d, j }) => {
        const pred = rows[j as number] as PlanRowDto;
        if (!pred.start || !pred.end || !succ.start || !succ.end) return null;
        const x = anchors(d.type, span(pred), span(succ));
        const hot = showCritical && floats.get(succ.id)?.critical && floats.get(pred.id)?.critical;
        return <path key={`${pred.id}-${succ.id}`} d={linkPath(d.type, x, { from: mid(j as number), to: mid(si) })} className={tone(hot, succ.conflict)} markerEnd="url(#gantt-arrow)" />;
      }))}
    </g>
  );
}

const diamond = (x: number, y: number, per: number) => ({ x: x + per / 2 - 8, y: y + 1, transform: `rotate(45 ${x + per / 2} ${y + 9})` });

function Milestone({ x, y, per, hot, label }: { x: number; y: number; per: number; hot: boolean; label: string }) {
  return <rect {...diamond(x, y, per)} width={16} height={16} className={hot ? 'fill-danger-700' : 'fill-orange-500'}><title>{label}</title></rect>;
}

function Summary({ x, y, w, hot, label }: { x: number; y: number; w: number; hot: boolean; label: string }) {
  const fill = hot ? 'fill-danger-700' : 'fill-ink-800';
  return <g><title>{label}</title><rect x={x} y={y + 5} width={w} height={8} rx={2} className={fill} /><path d={`M${x},${y + 13} v6 l5,-6 Z M${x + w},${y + 13} v6 l-5,-6 Z`} className={fill} /></g>;
}

interface BarProps {
  row: PlanRowDto;
  index: number;
  props: GanttChartProps;
  fill: string;
}

function ActivityBar({ row, index, props, fill }: BarProps & { hot: boolean }) {
  const { t } = useTranslation('projects');
  const { timeline } = props;
  const x = timeline.x(row.start as string);
  const w = Math.max(timeline.perDay, (row.days || 1) * timeline.perDay);
  const y = index * ROW_H + (ROW_H - BAR_H) / 2;
  const float = props.floats.get(row.id);
  const label = `${row.wbs} · ${row.name}`;
  const base = row.baselineStart && row.baselineEnd ? { x: timeline.x(row.baselineStart), w: Math.max(timeline.perDay, spanDays(row.baselineStart, row.baselineEnd) * timeline.perDay) } : null;
  return (
    <g>
      <title>{`${label} · ${row.start} → ${row.end}${float ? ` · ${t('plan.gantt.float', { n: float.float })}` : ''}`}</title>
      {props.showBaseline && base && <rect x={base.x} y={y + BAR_H + 2} width={base.w} height={4} rx={2} className="fill-neutral-500" />}
      <rect x={x} y={y} width={w} height={BAR_H} rx={4} className={`${fill} opacity-40`} />
      <rect x={x} y={y} width={(w * row.progress) / 100} height={BAR_H} rx={4} className={fill} />
      {w > 70 && <text x={x + 6} y={y + 13} className="fill-white text-[11px] font-semibold" pointerEvents="none">{row.name}</text>}
    </g>
  );
}

/** One row's mark on the chart: a diamond for a milestone, a bracket for a parent, a bar with its progress for an activity. */
function Bar({ row, index, props, fill }: BarProps) {
  const { timeline } = props;
  const x = timeline.x(row.start as string);
  const y = index * ROW_H + (ROW_H - BAR_H) / 2;
  const hot = props.showCritical && !!(props.floats.get(row.id)?.critical || props.criticalParents.has(row.id));
  const label = `${row.wbs} · ${row.name}`;
  if (row.milestone) return <Milestone x={x} y={y} per={timeline.perDay} hot={hot} label={label} />;
  if (!row.leaf) return <Summary x={x} y={y} w={Math.max(timeline.perDay, (row.days || 1) * timeline.perDay)} hot={hot} label={label} />;
  return <ActivityBar row={row} index={index} props={props} fill={hot ? 'fill-danger-700' : fill} hot={hot} />;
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
