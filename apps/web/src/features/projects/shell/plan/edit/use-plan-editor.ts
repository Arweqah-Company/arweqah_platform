import { checkPlan, type PlanItemInput, type PlanProblem } from '@arweqah-platform/shared';
import { useState } from 'react';
import { isError, toInputs, type EditError, type EditResult, type EditRow } from './plan-edit';

interface History {
  rows: EditRow[];
  past: EditRow[][];
  future: EditRow[][];
  saved: EditRow[];
  /** How many steps were behind the last save. */
  base: number;
}

/** The working copy of the plan while it is being edited: the rows, what was done before (for undo) and after (for redo), whether anything changed since it was opened or saved, the rows ticked in the table and the row to put the cursor in. */
export function usePlanEditor(initial: EditRow[]) {
  const [h, setH] = useState<History>({ rows: initial, past: [], future: [], saved: initial, base: 0 });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState<string | null>(null);

  /** Takes a new version of the rows (a typed cell, an insert…): the old one goes to the undo list and the redo list is emptied. */
  const commit = (next: EditRow[], focusKey?: string) => {
    setH((s) => ({ ...s, rows: next, past: [...s.past, s.rows], future: [] }));
    if (focusKey) setFocus(focusKey);
  };
  /** An operation that may be refused: the screen is told why. */
  const run = (result: EditResult, onError: (code: EditError) => void) => {
    if (isError(result)) onError(result.error);
    else commit(result.rows, result.focus);
  };
  const undo = () => setH((s) => (s.past.length ? { ...s, rows: s.past[s.past.length - 1] as EditRow[], past: s.past.slice(0, -1), future: [...s.future, s.rows] } : s));
  const redo = () => setH((s) => (s.future.length ? { ...s, rows: s.future[s.future.length - 1] as EditRow[], future: s.future.slice(0, -1), past: [...s.past, s.rows] } : s));
  return {
    rows: h.rows, commit, run, undo, redo, selected, setSelected, focus, setFocus,
    markSaved: () => setH((s) => ({ ...s, saved: s.rows, base: s.past.length })),
    changes: Math.max(h.rows === h.saved ? 0 : 1, Math.abs(h.past.length - h.base)),
    canUndo: h.past.length > 0, canRedo: h.future.length > 0,
    dirty: h.rows !== h.saved && JSON.stringify(toInputs(h.rows)) !== JSON.stringify(toInputs(h.saved)),
    inputs: (): PlanItemInput[] => toInputs(h.rows),
    problem: (lastLevel: number): PlanProblem | null => checkPlan(toInputs(h.rows), lastLevel),
  };
}
