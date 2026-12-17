import { budgetLineInputSchema, EXPENSE_STAGES, type ProjectCostsDto } from '@arweqah-platform/shared';
import { useQueryClient } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/api-client';
import { dropdownOf, RowChecker, zodMessages, type Choice } from '@/shared/data-exchange/mapping';
import type { ImportColumn, PreparedRow, SheetRow } from '@/shared/data-exchange/types';

const norm = (text: string): string => text.trim().toLowerCase();
const PATH_SEPARATOR = ' › ';

interface ReadContext { data: ProjectCostsDto; items: Choice[]; stages: Choice[]; headers: Record<string, string>; t: TFunction; common: TFunction }

/** The deliverable a row names by its plan number; an unknown number is a problem of the row. */
function deliverableOf(check: RowChecker, ctx: ReadContext) {
  const code = check.text('deliverable', true);
  const found = code === null ? undefined : ctx.data.deliverables.find((d) => norm(d.code) === norm(code));
  if (code !== null && !found) check.errors.push(ctx.t('costs.import.noDeliverable', { code }));
  return found;
}

/** Reads one sheet row: the deliverable by its number, the item and the line's own fields, with every problem found. */
function readRow(check: RowChecker, ctx: ReadContext) {
  const deliverable = deliverableOf(check, ctx);
  const itemId = check.choice('item', ctx.items, true);
  const parsed = budgetLineInputSchema.safeParse({ expenseItemId: itemId ?? undefined, description: check.text('description') ?? '', planned: check.number('planned') ?? undefined, expectedOn: check.date('expectedOn'), beneficiary: check.text('beneficiary') ?? '', stage: check.choice('stage', ctx.stages) ?? 'planned', spent: check.number('spent') });
  const errors = [...check.errors, ...(check.errors.length || parsed.success ? [] : zodMessages(parsed.error, ctx.headers, ctx.common))];
  return { deliverable, itemId, parsed, errors };
}

/**
 * Import of budget items into one project (FR-286): each row puts one catalog item on one deliverable of the plan, named by its number (`2.1`).
 * Only new lines are added: a row naming an item already on that deliverable, in the project or earlier in the file, is refused.
 */
export function useBudgetImport(projectId: string, data: ProjectCostsDto) {
  const { t } = useTranslation('projects');
  const { t: common } = useTranslation();
  const client = useQueryClient();
  const items: Choice[] = data.catalog.map((c) => ({ id: c.id, labels: [c.path.join(PATH_SEPARATOR), ...(data.catalog.filter((o) => o.name === c.name).length === 1 ? [c.name] : [])] }));
  const stages: Choice[] = EXPENSE_STAGES.map((s) => ({ id: s, labels: [t(`costs.stage.${s}`)] }));
  const columns: ImportColumn[] = [
    { id: 'deliverable', header: t('costs.import.deliverable'), required: true, options: data.deliverables.map((d) => d.code), hint: t('costs.import.deliverableHint') },
    { id: 'item', header: t('costs.import.item'), required: true, options: dropdownOf(items) },
    { id: 'description', header: t('costs.import.description') },
    { id: 'planned', header: t('costs.import.planned'), required: true },
    { id: 'expectedOn', header: t('costs.import.expectedOn'), format: 'date' },
    { id: 'beneficiary', header: t('costs.import.beneficiary') },
    { id: 'stage', header: t('costs.import.stage'), options: dropdownOf(stages), hint: t('costs.import.stageHint') },
    { id: 'spent', header: t('costs.import.spent'), hint: t('costs.import.spentHint') },
  ];
  const headers = Object.fromEntries(columns.map((c) => [c.id, c.header]));

  const prepare = (rows: SheetRow[]): PreparedRow[] => {
    const taken = new Set(data.lines.map((l) => `${l.deliverableId}|${l.expenseItemId}`));
    return rows.map((row) => {
      const read = readRow(new RowChecker(common, row.cells, headers), { data, items, stages, headers, t, common });
      const slot = read.deliverable && read.itemId ? `${read.deliverable.id}|${read.itemId}` : null;
      if (!read.errors.length && slot) {
        if (taken.has(slot)) read.errors.push(t('costs.import.duplicate'));
        else taken.add(slot);
      }
      const { deliverable, parsed, errors } = read;
      if (errors.length || !parsed.success || !deliverable) return { rowNumber: row.rowNumber, errors };
      return { rowNumber: row.rowNumber, errors, run: async () => { await apiClient.post(`/projects/${projectId}/costs/lines`, { deliverableId: deliverable.id, lines: [parsed.data] }); } };
    });
  };

  return { filename: 'project-budget', columns, prepare, onImported: () => void Promise.all([client.invalidateQueries({ queryKey: ['projects', 'costs', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] }), client.invalidateQueries({ queryKey: ['expense-items'] })]) };
}
