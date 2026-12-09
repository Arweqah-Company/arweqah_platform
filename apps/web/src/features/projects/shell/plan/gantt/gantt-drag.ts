import type { DependencyType, PlanRowDto, WorkCalendar } from '@arweqah-platform/shared';
import type { Timeline } from './gantt-scale';

/** What a drag on a bar does: the whole bar, its start edge or its end edge. */
export type DragMode = 'move' | 'left' | 'right';

/** Why a bar may not be dragged (the words are `plan.gantt.drag.<code>`). */
export type DragBlock = 'PLN-10' | 'PARENT' | 'DONE' | 'STARTED' | 'AUTO';

export interface DragFacts {
  /** The baseline is sent or approved: dates are locked. */
  locked: boolean;
  /** Dates come from durations and links, so the start edge is not dragged. */
  auto: boolean;
}

/** The reason a bar cannot be dragged this way, or null. A parent takes its dates from its activities; a locked baseline, a finished activity and a started one (it keeps its start) each say so. */
export function dragBlock(row: PlanRowDto, mode: DragMode, facts: DragFacts): DragBlock | null {
  if (!row.leaf) return 'PARENT';
  if (facts.locked) return 'PLN-10';
  if (row.progress >= 100 || row.actualEnd) return 'DONE';
  if (mode === 'move' && (row.progress > 0 || row.actualStart)) return 'STARTED';
  if (facts.auto && mode === 'left') return 'AUTO';
  return null;
}

/** The first working day on or after the drawn day under the pointer. */
const snapStart = (cal: WorkCalendar, day: string): string => cal.at(cal.first(day));
/** The last working day on or before it. */
const snapEnd = (cal: WorkCalendar, day: string): string => cal.at(cal.after(day) - 1);

/** The dates of a bar after it was dragged `dx` pixels (to the right, in the chart's own left-to-right axis): moving keeps the length in working days, the start edge never passes the end, the end edge never passes the start. */
export function dragDates(mode: DragMode, row: { start: string; end: string }, dx: number, axis: { timeline: Timeline; cal: WorkCalendar }): { start: string; end: string } {
  const { timeline, cal } = axis;
  if (mode === 'right') {
    const end = snapEnd(cal, timeline.dateAt(timeline.xEnd(row.end) + dx - 1));
    return { start: row.start, end: end < row.start ? row.start : end };
  }
  const start = snapStart(cal, timeline.dateAt(timeline.x(row.start) + dx));
  if (mode === 'left') return { start: start > row.end ? row.end : start, end: row.end };
  return { start, end: cal.finish(start, cal.span(row.start, row.end)) };
}

/** The link type from the end it leaves (`s` start, `e` end) to the end it arrives at: end→start FS, start→start SS, end→end FF, start→end SF. */
const LINK_TYPES: Record<string, DependencyType> = { es: 'FS', ss: 'SS', ee: 'FF', se: 'SF' };
export const linkType = (from: 's' | 'e', to: 's' | 'e'): DependencyType => LINK_TYPES[`${from}${to}`] as DependencyType;

/** Which end of a bar a pointer is nearer to (the chart runs left to right). */
export const nearerEnd = (px: number, x1: number, x2: number): 's' | 'e' => (px < (x1 + x2) / 2 ? 's' : 'e');
