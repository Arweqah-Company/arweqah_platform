import { floatsOf, type PlanRowDto } from '@arweqah-platform/shared';
import { useEffect, useMemo, useRef } from 'react';
import { PlanTable } from '../plan-table';
import type { PlanColumn } from '../plan-columns';
import { GanttChart } from './gantt-chart';
import type { GanttColorBy, GanttHighlight, PlanLayout } from './gantt-options';
import { buildTimeline, type GanttScale } from './gantt-scale';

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
  dataDate: string | null;
  collapsed: ReadonlySet<string>;
  onToggle: (id: string) => void;
  canUpdateProgress: boolean;
  /** Bumped each time «Today» is pressed. */
  todayTick: number;
}

const COMPACT: ReadonlySet<PlanColumn> = new Set<PlanColumn>(['progress']);

/** The float of every activity and the parents that hold a critical one, over the whole plan. */
export function criticalFacts(all: PlanRowDto[]) {
  const floats = floatsOf(all.map((r) => ({ id: r.id, leaf: r.leaf, start: r.start, end: r.end, links: r.dependencies.map((d) => ({ pred: d.predecessorId, type: d.type, lag: d.lag })) })));
  const parents = new Set<string>();
  all.forEach((row, i) => {
    for (let j = i + 1; j < all.length && (all[j] as PlanRowDto).level > row.level; j += 1) if (floats.get((all[j] as PlanRowDto).id)?.critical) { parents.add(row.id); break; }
  });
  return { floats, parents };
}

/** The plan as a table beside the time chart (or the chart alone), in one scroll box so each chart row sits on its table row. */
export function PlanGantt(props: PlanGanttProps) {
  const { rows, all, scale } = props;
  const facts = useMemo(() => criticalFacts(all), [all]);
  const dated = rows.filter((r) => r.start && r.end);
  const first = dated.map((r) => r.start as string).sort()[0] ?? props.today;
  const last = dated.map((r) => r.end as string).sort().at(-1) ?? props.today;
  const timeline = useMemo(() => buildTimeline(first < props.today ? first : props.today, last > props.today ? last : props.today, scale), [first, last, scale, props.today]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (props.todayTick > 0 && box.current) box.current.scrollLeft = Math.max(0, timeline.x(props.today) - 240) * (getComputedStyle(box.current).direction === 'rtl' ? -1 : 1);
  }, [props.todayTick, timeline, props.today]);
  return (
    <div ref={box} className="flex max-h-[70vh] overflow-auto rounded-3xl border border-neutral-200 bg-white">
      {props.layout === 'split' && <PlanTable projectId={props.projectId} rows={rows} collapsed={props.collapsed} onToggle={props.onToggle} canUpdateProgress={props.canUpdateProgress} visible={COMPACT} beside />}
      <div dir="ltr" className="shrink-0">
        <GanttChart rows={rows} timeline={timeline} today={props.today} me={props.me} colorBy={props.colorBy} highlight={props.highlight} showCritical={props.showCritical} showBaseline={props.showBaseline} dataDate={props.dataDate} floats={facts.floats} criticalParents={facts.parents} />
      </div>
    </div>
  );
}
