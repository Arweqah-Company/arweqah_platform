import { useState } from 'react';

/** The columns of the plan table a person can show or hide («#» and «item» stay). */
export const PLAN_COLUMNS = ['assignee', 'start', 'end', 'days', 'progress', 'status', 'deps'] as const;
export type PlanColumn = (typeof PLAN_COLUMNS)[number];

const STORAGE_KEY = 'project-plan-columns';

const read = (): Set<PlanColumn> => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null') as string[] | null;
    if (Array.isArray(saved)) return new Set(PLAN_COLUMNS.filter((c) => saved.includes(c)));
  } catch {
    /* unreadable: the default */
  }
  return new Set(PLAN_COLUMNS);
};

/** The columns shown, remembered in this browser (the product keeps them per list in the list settings). */
export function usePlanColumns(): { visible: ReadonlySet<PlanColumn>; set: (next: Set<PlanColumn>) => void; reset: () => void } {
  const [visible, setVisible] = useState<Set<PlanColumn>>(read);
  const set = (next: Set<PlanColumn>) => {
    setVisible(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      /* not saved: still applied now */
    }
  };
  return { visible, set, reset: () => set(new Set(PLAN_COLUMNS)) };
}
