import type { CareerContent, CareerImportContent } from '@arweqah-platform/shared';

type Learning = CareerContent['learning'];

/** The title's content after the file: what the file fills replaces it, the rest stays. */
export function mergeImport(current: CareerContent, patch: CareerImportContent): CareerContent {
  const { learning, ...fields } = patch;
  const merged = { ...current, ...fields };
  if (!learning) return merged;
  const periods = learning.periods ? keepUnitIds(current.learning, learning.periods) : current.learning.periods;
  return { ...merged, learning: { ...current.learning, ...learning, periods } };
}

/** A unit that keeps its name inside the same period keeps its id: the employees' progress points at it. */
function keepUnitIds(before: Learning, after: Learning['periods']): Learning['periods'] {
  const key = (period: string, unit: string): string => `${period}\u0000${unit}`;
  const ids = new Map<string, string[]>();
  for (const period of before.periods) {
    for (const unit of period.units) {
      if (unit.id) ids.set(key(period.name, unit.title), [...(ids.get(key(period.name, unit.title)) ?? []), unit.id]);
    }
  }
  return after.map((p) => ({ ...p, units: p.units.map((u) => ({ ...u, id: ids.get(key(p.name, u.title))?.shift() })) }));
}
