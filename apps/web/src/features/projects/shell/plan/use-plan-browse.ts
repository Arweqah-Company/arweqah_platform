import type { PlanDto } from '@arweqah-platform/shared';
import { useMemo, useState } from 'react';
import { SHOW_UNTIL_LEVEL } from './gantt/gantt-options';
import { criticalFacts } from './gantt/plan-gantt';
import { filterRows, hiddenByCollapse, type PlanView } from './plan-view';
import type { ViewState } from './view-ribbon';

const START_LOOK: ViewState = { layout: 'table', scale: 'week', showCritical: false, showBaseline: true, colorBy: 'plan', highlight: 'none', showUntil: 'all', chart: 'gantt' };

/** What a person has chosen to look at in the plan: the view tab, the search, what is collapsed, the layout and chart options; and the rows that result (view, search, «show until» and collapse applied), and how many activities are critical. */
export function usePlanBrowse(plan: PlanDto, me: string) {
  const [view, setView] = useState<PlanView>('all');
  const [term, setTerm] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [look, setLook] = useState<ViewState>(START_LOOK);
  const shown = filterRows(plan.rows, { view, term, me, today: plan.today }).filter((r) => r.level <= SHOW_UNTIL_LEVEL[look.showUntil]);
  const hidden = term.trim() ? new Set<string>() : hiddenByCollapse(shown, collapsed);
  const facts = useMemo(() => criticalFacts(plan.rows, plan.calendar), [plan.rows, plan.calendar]);
  const criticalCount = useMemo(() => [...facts.floats.values()].filter((f) => f.critical).length, [facts]);
  return {
    view, setView, term, setTerm, collapsed, look,
    setLook: (patch: Partial<ViewState>) => setLook((s) => ({ ...s, ...patch })),
    rows: shown.filter((r) => !hidden.has(r.id)),
    criticalCount, floats: facts.floats,
    toggle: (id: string) => setCollapsed((s) => { const next = new Set(s); if (next.has(id)) next.delete(id); else next.add(id); return next; }),
    expandAll: () => setCollapsed(new Set()),
    collapseAll: () => setCollapsed(new Set(plan.rows.filter((r) => !r.leaf).map((r) => r.id))),
  };
}
