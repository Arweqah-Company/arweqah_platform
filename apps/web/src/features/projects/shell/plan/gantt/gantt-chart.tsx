import { type Float, type PlanRowDto } from '@arweqah-platform/shared';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { barFill, isHighlighted, type GanttChartView, type GanttColorBy, type GanttHighlight } from './gantt-options';
import type { Timeline } from './gantt-scale';
import { barTip } from './gantt-tip';
import { dragBlock } from './gantt-drag';
import { useGanttPointer, type GanttEdit, type LinkState } from './use-gantt-pointer';

export const ROW_H = 40;
export const HEAD_H = 56;
const BAR_H = 18;
const EDGE = 6;

export interface GanttChartProps {
  rows: PlanRowDto[];
  timeline: Timeline;
  today: string;
  me: string;
  colorBy: GanttColorBy;
  highlight: GanttHighlight;
  showCritical: boolean;
  showBaseline: boolean;
  /** `gantt` plain, `track` with the baseline and the binding dates, `slack` with each activity's float drawn after its end. */
  chart: GanttChartView;
  dataDate: string | null;
  floats: ReadonlyMap<string, Float>;
  /** The ids of parents that have a critical activity under them. */
  criticalParents: ReadonlySet<string>;
  /** Row height: the editor's rows are taller than the reading table's. */
  rowH?: number;
  /** Present in edit mode: bars move and link. */
  edit?: GanttEdit;
}

/** The width of the work between two dates: its drawn columns, at least one. */
const barWidth = (timeline: Timeline, start: string, end: string): number => Math.max(timeline.perDay, timeline.xEnd(end) - timeline.x(start));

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
  rowH: number;
}

/** The elbow of one link: out of the predecessor, down or up between the rows, into the successor. */
function linkPath(type: string, x: { from: number; to: number }, y: { from: number; to: number }): string {
  const out = type === 'FS' || type === 'FF' ? x.from + 8 : x.from - 8;
  const into = type === 'FS' || type === 'SS' ? x.to - 8 : x.to + 8;
  return `M${x.from},${y.from} H${out} V${(y.from + y.to) / 2} H${into} V${y.to} H${x.to}`;
}

const tone = (hot: boolean | undefined, conflict: boolean) => (hot ? 'stroke-danger-700' : conflict ? 'stroke-orange-500' : 'stroke-neutral-700');

function Arrows({ rows, timeline, floats, showCritical, rowH }: ArrowCtx) {
  const at = new Map(rows.map((r, i) => [r.id, i]));
  const span = (r: PlanRowDto) => ({ x1: timeline.x(r.start as string), x2: timeline.xEnd(r.end as string) });
  const mid = (i: number) => i * rowH + rowH / 2;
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
  pointer: ReturnType<typeof useGanttPointer>;
}

const Baseline = ({ timeline, row, y }: { timeline: Timeline; row: PlanRowDto; y: number }) => (row.baselineStart && row.baselineEnd ? <rect x={timeline.x(row.baselineStart)} y={y + BAR_H + 2} width={barWidth(timeline, row.baselineStart, row.baselineEnd)} height={4} rx={2} className="fill-neutral-500" /> : null);

/** The float after an activity's end, in the «float details» view: a thin line as long as the float. */
function Slack({ timeline, row, y, float }: { timeline: Timeline; row: PlanRowDto; y: number; float: Float | undefined }) {
  if (!float || float.float <= 0 || row.progress >= 100 || row.actualEnd) return null;
  return <rect x={timeline.xEnd(row.end as string)} y={y + BAR_H / 2 - 1.5} width={float.float * timeline.perDay} height={3} rx={1.5} className="fill-neutral-500" />;
}

const BindingFlag = ({ timeline, day, y }: { timeline: Timeline; day: string; y: number }) => <path d={`M${timeline.xEnd(day) - 5},${y - 2} h10 l-5,8 Z`} className="fill-orange-500" />;

/** The marks around a bar that only some chart views draw: the baseline strip, the float after the end, and the binding-date flag. */
function Extras({ row, y, props }: { row: PlanRowDto; y: number; props: GanttChartProps }) {
  const { timeline, chart } = props;
  return (
    <>
      {(chart === 'track' || (chart === 'gantt' && props.showBaseline)) && <Baseline timeline={timeline} row={row} y={y} />}
      {chart === 'slack' && <Slack timeline={timeline} row={row} y={y} float={props.floats.get(row.id)} />}
      {chart !== 'gantt' && row.bindingDate && <BindingFlag timeline={timeline} day={row.bindingDate} y={y} />}
    </>
  );
}

/** An end handle of a bar, drawn when the pointer is over the bar (or a link is being drawn): drag from it to another bar to link them. */
function LinkHandle({ x, y, end, row, pointer, show }: { x: number; y: number; end: 's' | 'e'; row: PlanRowDto; pointer: BarProps['pointer']; show: boolean }) {
  return <circle cx={x} cy={y} r={5} data-link-handle={end} className={`cursor-crosshair fill-white stroke-link ${show ? '' : 'opacity-0 group-hover:opacity-100'}`} strokeWidth={2} onPointerDown={(e) => pointer.beginLink(row, end, e)} />;
}

/** What a bar answers to in edit mode: a hit area for the move, one for each edge, and the two link handles. */
function BarControls({ row, x, y, w, edit, pointer }: { row: PlanRowDto; x: number; y: number; w: number; edit: GanttEdit; pointer: BarProps['pointer'] }) {
  const frozen = dragBlock(row, 'move', edit);
  return (
    <>
      <rect x={x - 18} y={y} width={w + 36} height={BAR_H} className="fill-transparent" />
      <rect x={x} y={y} width={w} height={BAR_H} className={`fill-transparent ${frozen ? '' : 'cursor-grab'}`} data-bar-id={row.id} onPointerDown={(e) => pointer.beginDrag(row, 'move', e)} />
      <rect x={x} y={y} width={EDGE} height={BAR_H} className="cursor-ew-resize fill-transparent" onPointerDown={(e) => pointer.beginDrag(row, 'left', e)} />
      <rect x={x + w - EDGE} y={y} width={EDGE} height={BAR_H} className="cursor-ew-resize fill-transparent" onPointerDown={(e) => pointer.beginDrag(row, 'right', e)} />
      {!edit.locked && <LinkHandle x={x - 10} y={y + BAR_H / 2} end="s" row={row} pointer={pointer} show={!!pointer.link} />}
      {!edit.locked && <LinkHandle x={x + w + 10} y={y + BAR_H / 2} end="e" row={row} pointer={pointer} show={!!pointer.link} />}
    </>
  );
}

function ActivityBar({ row, index, props, fill, pointer }: BarProps) {
  const { t } = useTranslation('projects');
  const { timeline, edit } = props;
  const rowH = props.rowH ?? ROW_H;
  const shown = pointer.preview(row) ?? { start: row.start as string, end: row.end as string };
  const x = timeline.x(shown.start);
  const w = barWidth(timeline, shown.start, shown.end);
  const y = index * rowH + (rowH - BAR_H) / 2;
  const tip = barTip(row, { rows: props.rows, float: props.floats.get(row.id), frozen: edit ? dragBlock(row, 'move', edit) : null }, t);
  const moved = shown.start !== row.start || shown.end !== row.end;
  return (
    <g className="group">
      <title>{tip}</title>
      <Extras row={row} y={y} props={props} />
      {moved && <rect x={timeline.x(row.start as string)} y={y} width={barWidth(timeline, row.start as string, row.end as string)} height={BAR_H} rx={4} className="fill-none stroke-neutral-500" strokeDasharray="3 2" />}
      <rect x={x} y={y} width={w} height={BAR_H} rx={4} className={`${fill} opacity-40`} />
      <rect x={x} y={y} width={(w * row.progress) / 100} height={BAR_H} rx={4} className={fill} />
      {w > 70 && <text x={x + 6} y={y + 13} className="fill-white text-[11px] font-semibold" pointerEvents="none">{row.name}</text>}
      {edit && <BarControls row={row} x={x} y={y} w={w} edit={edit} pointer={pointer} />}
    </g>
  );
}

/** One row's mark on the chart: a diamond for a milestone, a bracket for a parent, a bar with its progress for an activity. */
function Bar({ row, index, props, fill, pointer }: BarProps) {
  const { t } = useTranslation('projects');
  const { timeline } = props;
  const x = timeline.x(row.start as string);
  const y = index * (props.rowH ?? ROW_H) + ((props.rowH ?? ROW_H) - BAR_H) / 2;
  const hot = props.showCritical && !!(props.floats.get(row.id)?.critical || props.criticalParents.has(row.id));
  const label = barTip(row, { rows: props.rows, float: props.floats.get(row.id), frozen: row.leaf ? null : 'PARENT' }, t);
  if (row.milestone) return <Milestone x={x} y={y} per={timeline.perDay} hot={hot} label={label} />;
  if (!row.leaf) return <Summary x={x} y={y} w={barWidth(timeline, row.start as string, row.end as string)} hot={hot} label={label} />;
  return <ActivityBar row={row} index={index} props={props} fill={hot ? 'fill-danger-700' : fill} pointer={pointer} />;
}

/** The line drawn from a bar's end to the pointer while a link is being made. */
const LinkLine = ({ link }: { link: LinkState }) => <line x1={link.x1} y1={link.y1} x2={link.x} y2={link.y} className="stroke-link" strokeWidth={2} strokeDasharray="5 3" pointerEvents="none" />;

/** The time chart of the plan in SVG: month and day bands, a band behind each row, the today line, a bar for each activity with its progress inside, a bracket for each parent, a diamond for each milestone, and an arrow for each dependency. The critical ones turn red when asked, and a highlight fades the rest. In edit mode bars are dragged (whole, start edge, end edge) and linked from their end handles. Time runs left to right in both languages. */
export function GanttChart(props: GanttChartProps) {
  const { t } = useTranslation('projects');
  const { rows, timeline, today } = props;
  const rowH = props.rowH ?? ROW_H;
  const svg = useRef<SVGSVGElement>(null);
  const pointer = useGanttPointer({ svg, rows, timeline, rowH, headH: HEAD_H, edit: props.edit });
  const stages = stageIndex(rows);
  const assignees = [...new Set(rows.flatMap((r) => (r.assignee ? [r.assignee.userId] : [])))];
  const weekEnd = new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  const height = HEAD_H + rows.length * rowH;
  return (
    <svg ref={svg} role="img" aria-label={t('plan.gantt.label')} width={timeline.width} height={height} className="block shrink-0 touch-none select-none bg-white text-fg" {...pointer.handlers}>
      <defs><marker id="gantt-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" className="fill-neutral-700" /></marker></defs>
      <g>
        {timeline.top.map((x) => <g key={`t${x.x}`}><rect x={x.x} y={0} width={x.width} height={HEAD_H / 2} className="fill-neutral-50 stroke-neutral-200" /><text x={x.x + 6} y={19} className="fill-muted text-[11px] font-semibold">{x.label}</text></g>)}
        {timeline.bottom.map((x) => <g key={`b${x.x}`}><rect x={x.x} y={HEAD_H / 2} width={x.width} height={HEAD_H / 2} className="fill-neutral-50 stroke-neutral-200" />{x.width >= 12 && <text x={x.x + x.width / 2} y={HEAD_H - 10} textAnchor="middle" className="fill-muted text-[10px]">{x.label}</text>}</g>)}
      </g>
      <g transform={`translate(0 ${HEAD_H})`}>
        {rows.map((row, i) => <rect key={row.id} x={0} y={i * rowH} width={timeline.width} height={rowH} className={`${row.leaf ? 'fill-white' : 'fill-neutral-50'} stroke-neutral-200`} />)}
        {timeline.holidays.map((x) => <rect key={`h${x}`} x={x} y={0} width={timeline.perDay} height={rows.length * rowH} className="fill-neutral-200 opacity-60" />)}
        <line x1={timeline.x(today)} x2={timeline.x(today)} y1={0} y2={rows.length * rowH} className="stroke-orange-500" strokeWidth={1.5} strokeDasharray="4 3" />
        {props.dataDate && <line x1={timeline.xEnd(props.dataDate)} x2={timeline.xEnd(props.dataDate)} y1={0} y2={rows.length * rowH} className="stroke-link" strokeWidth={1.5}><title>{t('plan.gantt.dataDate')}</title></line>}
        <Arrows rows={rows} timeline={timeline} floats={props.floats} showCritical={props.showCritical} rowH={rowH} />
        {rows.map((row, i) => {
          if (!row.start || !row.end) return null;
          const fade = !isHighlighted(row, props.highlight, { me: props.me, today, weekEnd, float: props.floats.get(row.id)?.float ?? null });
          return <g key={row.id} className={fade ? 'opacity-25' : ''}><Bar row={row} index={i} props={props} pointer={pointer} fill={barFill(row, props.colorBy, { assignees, stage: stages[i] as number })} /></g>;
        })}
      </g>
      {pointer.link && <LinkLine link={pointer.link} />}
    </svg>
  );
}
