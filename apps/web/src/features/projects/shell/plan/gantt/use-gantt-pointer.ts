import { type PlanRowDto, type WorkCalendar } from '@arweqah-platform/shared';
import { useState, type PointerEvent, type RefObject } from 'react';
import { dragBlock, dragDates, nearerEnd, type DragBlock, type DragMode } from './gantt-drag';
import type { Timeline } from './gantt-scale';

/** What the chart may change while the plan is in edit mode, and how it tells the editor. */
export interface GanttEdit {
  /** The baseline is sent or approved. */
  locked: boolean;
  /** Dates come from durations and links. */
  auto: boolean;
  cal: WorkCalendar;
  onDates: (id: string, dates: { start: string; end: string }, mode: DragMode) => void;
  onLink: (from: { id: string; end: 's' | 'e' }, to: { id: string; end: 's' | 'e' }) => void;
  onBlocked: (code: DragBlock) => void;
}

interface Args {
  svg: RefObject<SVGSVGElement | null>;
  rows: PlanRowDto[];
  timeline: Timeline;
  rowH: number;
  headH: number;
  edit: GanttEdit | undefined;
}

interface DragState { id: string; mode: DragMode; x0: number; dx: number }
export interface LinkState { id: string; end: 's' | 'e'; x1: number; y1: number; x: number; y: number }

/** The mouse and touch work on the chart: dragging a bar (move, start edge, end edge), and drawing a link from a bar's end to another bar. The preview of a drag is shown while it goes; the editor is told once, on release. */
export function useGanttPointer({ svg, rows, timeline, rowH, headH, edit }: Args) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const [link, setLink] = useState<LinkState | null>(null);
  const point = (e: PointerEvent) => {
    const box = (svg.current as SVGSVGElement).getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const rowCentre = (index: number) => headH + index * rowH + rowH / 2;

  const beginDrag = (row: PlanRowDto, mode: DragMode, e: PointerEvent) => {
    if (!edit) return;
    const block = dragBlock(row, mode, edit);
    if (block) return edit.onBlocked(block);
    svg.current?.setPointerCapture(e.pointerId);
    setDrag({ id: row.id, mode, x0: e.clientX, dx: 0 });
  };
  const beginLink = (row: PlanRowDto, end: 's' | 'e', e: PointerEvent) => {
    if (!edit) return;
    e.stopPropagation();
    svg.current?.setPointerCapture(e.pointerId);
    const at = point(e);
    const x1 = end === 's' ? timeline.x(row.start as string) : timeline.xEnd(row.end as string);
    setLink({ id: row.id, end, x1, y1: rowCentre(rows.indexOf(row)), x: at.x, y: at.y });
  };
  const onPointerMove = (e: PointerEvent) => {
    if (drag) setDrag({ ...drag, dx: e.clientX - drag.x0 });
    if (link) setLink({ ...link, ...point(e) });
  };
  const finishLink = (at: { x: number; y: number }, from: LinkState) => {
    const target = rows[Math.floor((at.y - headH) / rowH)];
    if (!target || !target.start || !target.end || target.id === from.id) return;
    const x1 = timeline.x(target.start);
    const x2 = timeline.xEnd(target.end);
    if (at.x >= x1 - 12 && at.x <= x2 + 12) edit?.onLink({ id: from.id, end: from.end }, { id: target.id, end: nearerEnd(at.x, x1, x2) });
  };
  const onPointerUp = (e: PointerEvent) => {
    if (drag && edit) {
      const row = rows.find((r) => r.id === drag.id);
      if (row?.start && row.end && drag.dx !== 0) {
        const next = dragDates(drag.mode, { start: row.start, end: row.end }, drag.dx, { timeline, cal: edit.cal });
        if (next.start !== row.start || next.end !== row.end) edit.onDates(row.id, next, drag.mode);
      }
    }
    if (link) finishLink(point(e), link);
    setDrag(null);
    setLink(null);
  };
  /** The dates a bar shows while it is dragged, or null when it is not. */
  const preview = (row: PlanRowDto): { start: string; end: string } | null => {
    if (!drag || drag.id !== row.id || !edit || !row.start || !row.end) return null;
    return dragDates(drag.mode, { start: row.start, end: row.end }, drag.dx, { timeline, cal: edit.cal });
  };
  return { link, dragging: drag !== null, beginDrag, beginLink, preview, handlers: { onPointerMove, onPointerUp, onPointerCancel: () => { setDrag(null); setLink(null); } } };
}
