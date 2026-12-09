import type { PlanDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { linkType, type DragBlock, type DragMode } from '../gantt/gantt-drag';
import type { GanttEdit } from '../gantt/use-gantt-pointer';
import type { EditRow } from './plan-edit';
import { addLinkRows, recalcRows, type Ctx } from './plan-schedule-ops';

interface Editor {
  rows: EditRow[];
}

interface Sched {
  ctx: Ctx;
  dateMode: 'manual' | 'auto';
  startDay: string;
  settle: (rows: EditRow[]) => void;
}

/** What dragging and linking on the chart do to the working rows: a bar's dates (a move in automatic dates becomes a «not earlier than» that the predecessors must allow, PLN-18), and a link from one bar's end to another's. Each says what it did, and what it refused and why. */
export function useChartEdits(editor: Editor, sched: Sched, plan: PlanDto): GanttEdit {
  const { t } = useTranslation('projects');
  const nameOf = (key: string) => editor.rows.find((r) => r.key === key)?.name ?? '';
  const say = (mode: DragMode, name: string, dates: { start: string; end: string }) =>
    toast.success(t(`plan.gantt.done.${mode}`, { name, ...dates, days: t('plan.band.workDays', { count: sched.ctx.cal.span(dates.start, dates.end) }) }));
  /** A move in automatic mode: «not earlier than» the new start, refused when the links ask for a later one. */
  const autoMove = (key: string, start: string) => {
    const free = recalcRows(editor.rows.map((r) => (r.key === key ? { ...r, noEarlierThan: null } : r)), sched.startDay, sched.ctx);
    const row = (free.status === 'changed' ? free.rows : editor.rows).find((r) => r.key === key) as EditRow;
    if (row.start && start < row.start) {
      toast.error(t('plan.gantt.earliest', { day: row.start }));
      return false;
    }
    sched.settle(editor.rows.map((r) => (r.key === key ? { ...r, noEarlierThan: start } : r)));
    return true;
  };
  const onDates = (key: string, dates: { start: string; end: string }, mode: DragMode) => {
    if (sched.dateMode === 'auto' && mode === 'move') {
      if (autoMove(key, dates.start)) say(mode, nameOf(key), dates);
      return;
    }
    sched.settle(editor.rows.map((r) => (r.key === key ? { ...r, ...dates } : r)));
    say(mode, nameOf(key), dates);
  };
  const onLink: GanttEdit['onLink'] = (from, to) => {
    const type = linkType(from.end, to.end);
    const result = addLinkRows(editor.rows, { from: from.id, to: to.id, type }, sched.ctx);
    if ('error' in result) return toast.error(t(`plan.gantt.link.${result.error}`, { from: nameOf(from.id), to: nameOf(to.id) }));
    sched.settle(result.rows);
    toast.success(t('plan.gantt.link.made', { type, from: nameOf(from.id), to: nameOf(to.id) }));
  };
  const locked = plan.baselineState === 'submitted' || plan.baselineState === 'approved';
  const onBlocked = (code: DragBlock) => toast.info(t(`plan.gantt.drag.${code}`));
  return { locked, auto: sched.dateMode === 'auto', cal: sched.ctx.cal, onDates, onLink, onBlocked };
}
