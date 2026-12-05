import type { CostFiguresDto, CostLevelRowDto, CostMonthRowDto } from '@arweqah-platform/shared';
import { EXPENSE_STAGES, isSpentStage, type ExpenseStage } from '@arweqah-platform/shared';

/** What the figures need of a line. */
export interface FigureLine {
  stage: ExpenseStage;
  planned: number;
  spent: number | null;
  expectedOn: string | null;
}

const round = (n: number) => Math.round(n * 100) / 100;
const sum = (lines: FigureLine[], pick: (l: FigureLine) => number) => round(lines.reduce((total, l) => total + pick(l), 0));

/** A line counts in the budget unless it is cancelled. */
export const counts = (l: FigureLine): boolean => l.stage !== 'cancelled';
/** The amount a line has spent: its recorded amount in `spent` and `unsettled`, nothing otherwise. */
export const spentOf = (l: FigureLine): number => (isSpentStage(l.stage) ? l.spent ?? l.planned : 0);
/** What is left of a line's own budget; a cancelled line has none. */
export const remainingOf = (l: FigureLine): number => (counts(l) ? round(l.planned - spentOf(l)) : 0);

export const emptyByStage = (): { stage: ExpenseStage; count: number; amount: number }[] => EXPENSE_STAGES.map((stage) => ({ stage, count: 0, amount: 0 }));

export function costFigures(lines: FigureLine[], contract: { value: number; vatPercent: number } | null): CostFiguresDto {
  const live = lines.filter(counts);
  const budget = sum(live, (l) => l.planned);
  const spent = sum(live, spentOf);
  const due = sum(live.filter((l) => l.stage === 'due'), (l) => l.planned);
  const plannedOnly = sum(live.filter((l) => l.stage === 'planned'), (l) => l.planned);
  return { contractValue: contract?.value ?? null, budget, expected: round(plannedOnly + due + spent), spent, due, remaining: round(budget - spent), plannedOnly, margin: contract ? round(contract.value - budget / (1 + contract.vatPercent / 100)) : null };
}

/** The lines by month of their expected date: planned, due and spent amounts; a cancelled line and a line without a date are left out. */
export function costMonths(lines: FigureLine[]): CostMonthRowDto[] {
  const months = new Map<string, CostMonthRowDto>();
  for (const l of lines.filter((x) => counts(x) && x.expectedOn)) {
    const month = (l.expectedOn as string).slice(0, 7);
    const row = months.get(month) ?? { month, planned: 0, due: 0, spent: 0 };
    if (l.stage === 'planned') row.planned = round(row.planned + l.planned);
    else if (l.stage === 'due') row.due = round(row.due + l.planned);
    else row.spent = round(row.spent + spentOf(l));
    months.set(month, row);
  }
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
}

/** One catalog node's row of the statistics: its lines, deliverables, budget, spent, share of the whole budget and the stages. */
export function levelRow(node: { nodeId: string; name: string; path: string[] }, lines: (FigureLine & { deliverableId: string })[], totalBudget: number): CostLevelRowDto {
  const live = lines.filter(counts);
  const budget = sum(live, (l) => l.planned);
  const byStage = emptyByStage().map((s) => {
    const of = lines.filter((l) => l.stage === s.stage);
    return { ...s, count: of.length, amount: sum(of, (l) => (isSpentStage(l.stage) ? spentOf(l) : l.planned)) };
  });
  return { ...node, lines: lines.length, deliverables: new Set(lines.map((l) => l.deliverableId)).size, budget, spent: sum(live, spentOf), share: totalBudget > 0 ? round((budget / totalBudget) * 100) : 0, byStage };
}
