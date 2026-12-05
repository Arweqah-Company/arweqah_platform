import { EXPENSE_STAGES, type BudgetLineDto, type ExpenseStage } from '@arweqah-platform/shared';
import { matchesText } from '@/shared/lib/text-match';

export const STAGE_TONE: Record<ExpenseStage, 'neutral' | 'info' | 'success' | 'warning' | 'danger'> = { planned: 'neutral', due: 'warning', spent: 'success', unsettled: 'danger', cancelled: 'neutral' };
export const STAGES = EXPENSE_STAGES;

export interface LineFilters {
  q?: string;
  stage?: string;
  deliverable?: string;
  stamp?: string;
  group?: string;
}

/** The lines the search and the filters leave: the search looks in the item, the description, the beneficiary and the deliverable. */
export function filterLines(lines: BudgetLineDto[], f: LineFilters): BudgetLineDto[] {
  return lines.filter(
    (l) =>
      (!f.stage || l.stage === f.stage) &&
      (!f.deliverable || l.deliverableId === f.deliverable) &&
      (!f.stamp || l.path[0] === f.stamp) &&
      (!f.group || l.path[1] === f.group) &&
      (!f.q || matchesText([l.itemName, l.description, l.beneficiary, l.deliverableName, l.deliverableCode], f.q)),
  );
}

/** How many lines are in each stage (the chips above the table). */
export const stageCounts = (lines: BudgetLineDto[]): Record<ExpenseStage, number> => Object.fromEntries(STAGES.map((s) => [s, lines.filter((l) => l.stage === s).length])) as Record<ExpenseStage, number>;

/** The path under the item name: group › item (the stamp is only in the export). */
export const pathText = (l: Pick<BudgetLineDto, 'path'>): string => l.path.join(' · ');

export const percent = (part: number, whole: number): number => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0);
