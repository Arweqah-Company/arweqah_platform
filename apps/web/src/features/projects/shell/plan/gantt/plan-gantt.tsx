import { floatsOf, workCalendar, type PlanCalendarDto, type PlanRowDto } from '@arweqah-platform/shared';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PlanTable } from '../plan-table';
import { Splitter, useColumnWidths } from '../column-widths';
import { TRACK_COLUMNS, type PlanColumn } from '../plan-columns';
import { GanttChart } from './gantt-chart';
import type { GanttChartView, GanttColorBy, GanttHighlight, PlanLayout } from './gantt-options';
import { buildTimeline, type GanttScale } from './gantt-scale';
import { useFreeWidth } from './use-free-width';

export interface PlanGanttProps {
  projectId: string;
  /** The rows shown (the collapse and the «show until» level already applied). */
  rows: PlanRowDto[];
  /** All rows, so float and critical path are worked out on the whole plan. */
  all: PlanRowDto[];
  today: string;
  me: string;
  layout: Exclude<PlanLayout, 'table'>;
  scale: GanttScale;
  colorBy: GanttColorBy;
  highlight: GanttHighlight;
  showCritical: boolean;
  showBaseline: boolean;
  chart: GanttChartView;
  dataDate: string | null;
  calendar: PlanCalendarDto;
  collapsed: ReadonlySet<string>;
  onToggle: (id: string) => void;
  canUpdateProgress: boolean;
  /** Bumped each time «Today» is pressed. */
  todayTick: number;
}

const COMPACT: ReadonlySet<PlanColumn> = new Set<PlanColumn>(['progress']);
const TRACKED: ReadonlySet<PlanColumn> = new Set<PlanColumn>(['progress', ...TRACK_COLUMNS]);
/** The chart alone still names each row: only the number and the item. */
const NAMES_ONLY: ReadonlySet<PlanColumn> = new Set<PlanColumn>();

/** The float of every activity and the parents that hold a critical one, over the whole plan. */
export function criticalFacts(all: PlanRowDto[], calendar: PlanCalendarDto) {
  const floats = floatsOf(all.map((r) => ({ id: r.id, leaf: r.leaf, start: r.start, end: r.end, mustEnd: r.bindingDate, done: r.progress >= 100 || !!r.actualEnd, links: r.dependencies.map((d) => ({ pred: d.predecessorId, type: d.type, lag: d.lag })) })), workCalendar(calendar));
  const parents = new Set<string>();
  all.forEach((row, i) => {
    for (let j = i + 1; j < all.length && (all[j] as PlanRowDto).level > row.level; j += 1) if (floats.get((all[j] as PlanRowDto).id)?.critical) { parents.add(row.id); break; }
  });
  return { floats, parents };
}

/** The width a person gave the table beside the chart (only when both are shown). */
const splitWidth = (width: number | undefined, layout: string) => (width && layout === 'split' ? { width } : undefined);

/** The plan as a table beside the time chart (or the chart alone), in one scroll box so each chart row sits on its table row. */
export function PlanGantt(props: PlanGanttProps) {
  const { t, i18n } = useTranslation('projects');
  const rtl = i18n.dir() === 'rtl';
  const { rows, all, scale } = props;
  const box = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLDivElement>(null);
  const free = useFreeWidth(box, side);
  const split = useColumnWidths().widths.split;
  const sideWidth = splitWidth(split, props.layout);
  const facts = useMemo(() => criticalFacts(all, props.calendar), [all, props.calendar]);
  const dated = rows.filter((r) => r.start && r.end);
  const first = dated.map((r) => r.start as string).sort()[0] ?? props.today;
  const last = dated.map((r) => r.end as string).sort().at(-1) ?? props.today;
  const timeline = useMemo(() => buildTimeline(first < props.today ? first : props.today, last > props.today ? last : props.today, scale, { calendar: props.calendar, minWidth: free }), [first, last, scale, props.today, props.calendar, free]);
  useEffect(() => {
    if (props.todayTick > 0 && box.current) box.current.scrollLeft = Math.max(0, timeline.x(props.today) - 240);
  }, [props.todayTick, timeline, props.today]);
  const table = (
      <div ref={side} style={sideWidth} className={`sticky z-20 shrink-0 bg-white ${rtl ? 'end-0 border-s' : 'start-0 border-e'} border-neutral-200`}>
        {props.layout === 'split' && <Splitter target={side} edge={rtl ? 'left' : 'right'} />}
        <div dir={i18n.dir()}>
        <PlanTable projectId={props.projectId} rows={rows} collapsed={props.collapsed} onToggle={props.onToggle} canUpdateProgress={props.canUpdateProgress} visible={props.layout === 'split' ? (props.chart === 'track' ? TRACKED : COMPACT) : NAMES_ONLY} beside floats={facts.floats} showCritical={props.showCritical} />
        </div>
      </div>
  );
  const chart = (
      <div className="min-w-fit grow">
        <GanttChart rows={rows} timeline={timeline} today={props.today} me={props.me} colorBy={props.colorBy} highlight={props.highlight} showCritical={props.showCritical} showBaseline={props.showBaseline} chart={props.chart} dataDate={props.dataDate} floats={facts.floats} criticalParents={facts.parents} />
      </div>
  );
  return (
    <div ref={box} dir="ltr" role="region" tabIndex={0} aria-label={t('plan.gantt.label')} className="flex max-h-[70vh] overflow-auto rounded-3xl border border-neutral-200 bg-white">
      {rtl ? <>{chart}{table}</> : <>{table}{chart}</>}
    </div>
  );
}
