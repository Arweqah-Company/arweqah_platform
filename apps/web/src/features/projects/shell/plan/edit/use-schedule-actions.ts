import { parseLinks, type PlanDateMode, type PlanDependencyInput, type PlanDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { EditRow } from './plan-edit';
import { fitRows, linkSelected, recalcRows, scheduleRows, setDuration, unlinkSelected, type OpResult } from './plan-schedule-ops';

interface Editor {
  rows: EditRow[];
  selected: ReadonlySet<string>;
  commit: (rows: EditRow[]) => void;
}

/** What the dates and dependencies buttons do to the working rows, with the message for each outcome: the date mode, «calculate now», «fit to project end», «schedule by dependencies», «link» / «unlink», the typed «3FS+2», the duration box and the dependencies window. In automatic mode every edit recalculates the dates. */
export function useScheduleActions(editor: Editor, plan: PlanDto, initialMode: PlanDateMode) {
  const { t } = useTranslation('projects');
  const [dateMode, setDateMode] = useState<PlanDateMode>(initialMode);
  const [depsOf, setDepsOf] = useState<number | null>(null);
  const [dataDate, setDataDate] = useState<string | null>(plan.dataDate);
  const start = plan.projectStart ?? plan.today;
  const say = (r: OpResult, done: (n: number) => string) => {
    if (r.status === 'cycle') return toast.error(t('plan.sched.cycle'));
    if (r.status === 'none') return toast.info(t('plan.sched.none'));
    if (r.status === 'unchanged') return toast.info(t('plan.sched.unchanged'));
    editor.commit(r.rows);
    toast.success(done(r.count));
  };
  /** In automatic mode a change to durations or links gives new dates at once. */
  const settle = (rows: EditRow[]) => {
    if (dateMode !== 'auto') return editor.commit(rows);
    const r = recalcRows(rows, start, plan.today);
    if (r.status === 'cycle') toast.error(t('plan.sched.cycle'));
    editor.commit(r.status === 'cycle' ? rows : r.rows);
  };
  const toggleMode = () => {
    const next: PlanDateMode = dateMode === 'auto' ? 'manual' : 'auto';
    setDateMode(next);
    if (next === 'manual') return toast.info(t('plan.sched.manualOn'));
    const r = recalcRows(editor.rows, start, plan.today);
    if (r.status === 'cycle') return toast.error(t('plan.sched.cycle'));
    if (r.status === 'changed') editor.commit(r.rows);
    toast.success(r.status === 'changed' ? t('plan.sched.recalculated', { n: r.count }) : t('plan.sched.matches'));
  };
  const fit = () => {
    if (!plan.projectStart || !plan.projectEnd) return toast.error(t('plan.sched.noProjectDates'));
    say(fitRows(editor.rows, { start: plan.projectStart, end: plan.projectEnd }, plan.today), (n) => t('plan.sched.fitted', { n }));
  };
  const typed = (key: string, text: string, wbsToKey: ReadonlyMap<string, string>) => {
    const parsed = text.trim() ? parseLinks(text, wbsToKey) : { links: [] };
    if ('bad' in parsed) return toast.error(t('plan.sched.badLink', { text: parsed.bad }));
    settle(editor.rows.map((r) => (r.key === key ? { ...r, dependencies: parsed.links } : r)));
  };
  return {
    dateMode, dataDate, setDataDate, depsOf, closeDeps: () => setDepsOf(null), openDeps: setDepsOf,
    toggleMode,
    calculate: () => say(recalcRows(editor.rows, start, plan.today), (n) => t('plan.sched.recalculated', { n })),
    fit,
    schedule: () => say(scheduleRows(editor.rows, plan.today), (n) => t('plan.sched.scheduled', { n })),
    link: () => {
      const r = linkSelected(editor.rows, editor.selected, plan.today);
      if (r.count === 0) return toast.error(t('plan.sched.linkNeedTwo'));
      settle(r.rows);
      toast.success(t('plan.sched.linked', { n: r.count }));
    },
    unlink: () => {
      const r = unlinkSelected(editor.rows, editor.selected);
      if (r.count === 0) return toast.info(t('plan.sched.nothingToUnlink'));
      settle(r.rows);
      toast.success(t('plan.sched.unlinked', { n: r.count }));
    },
    duration: (index: number, days: number) => settle(setDuration(editor.rows, index, days, plan.today)),
    typed,
    saveDeps: (links: PlanDependencyInput[]) => {
      const row = editor.rows[depsOf as number] as EditRow;
      settle(editor.rows.map((r) => (r.key === row.key ? { ...r, dependencies: links } : r)));
      setDepsOf(null);
    },
  };
}
