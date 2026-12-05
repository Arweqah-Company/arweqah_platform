import { isLeaf, type PlanItemInput } from '@arweqah-platform/shared';
import type { PlanItemView } from '../types/project-plan.types';

/** While the baseline is sent for approval or approved, a save may change progress, people, links and actual dates, but not the structure (rows, order, levels, names) or the planned dates. */
export function breaksLock(stored: PlanItemView[], incoming: PlanItemInput[]): boolean {
  if (stored.length !== incoming.length) return true;
  return stored.some((row, i) => {
    const next = incoming[i] as PlanItemInput;
    const sameShape = next.id === row.id && next.level === row.level && next.name === row.name;
    return !sameShape || (isLeaf(incoming, i) && (next.start !== row.start || next.end !== row.end));
  });
}

/** The baseline cycle: where each action may start and where it ends. */
export const BASELINE_FLOW = {
  set: { from: ['none', 'proposed', 'open'], to: 'proposed' },
  submit: { from: ['proposed'], to: 'submitted' },
  approve: { from: ['submitted'], to: 'approved' },
  reopen: { from: ['submitted', 'approved'], to: 'open' },
} as const;
