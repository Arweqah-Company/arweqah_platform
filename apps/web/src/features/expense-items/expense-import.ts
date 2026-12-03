import { createExpenseItemSchema, type ExpenseItemDto, type ExpenseLevel } from '@arweqah-platform/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/api-client';
import { dropdownOf, RowChecker, zodMessages, type Choice } from '@/shared/data-exchange/mapping';
import type { ImportColumn, PreparedRow, SheetRow } from '@/shared/data-exchange/types';
import { useLevelName } from './expense-list';

/** The parent a row names is not in the catalog (nor created earlier in the file). */
export class ParentNotFoundError extends Error {}

const SEPARATOR =/\s*[›>/]\s*/;

/** The names of a path written in a cell (`طابع › مجموعة`), separated by › or > or /. */
export const parsePath = (text: string): string[] => text.split(SEPARATOR).map((p) => p.trim()).filter(Boolean);

const samePath = (a: string[], b: string[]) => a.length === b.length && a.every((name, i) => name.toLowerCase() === b[i]?.toLowerCase());

/** Finds the parent a row names among the nodes saved so far (a parent created earlier in the same file counts); a stamp has none. */
export async function resolveParent(path: string[]): Promise<string | null> {
  if (path.length === 0) return null;
  const items = await apiClient.get<ExpenseItemDto[]>('/expense-items');
  const parent = items.find((n) => samePath(n.path, path));
  if (!parent) throw new ParentNotFoundError(path.join(' › '));
  return parent.id;
}

/** Import of the expense catalog from a file: the parent's path, the name and the level (stamp, group or item). */
export function useExpenseImport() {
  const { t } = useTranslation('expense-items');
  const { t: common } = useTranslation();
  const client = useQueryClient();
  const levelName = useLevelName();
  const choices: Choice[] = ([1, 2, 3] as ExpenseLevel[]).map((l) => ({ id: String(l), labels: [levelName(l)] }));
  const columns: ImportColumn[] = [
    { id: 'parent', header: t('import.parent'), hint: t('import.parentHint') },
    { id: 'name', header: t('name'), required: true },
    { id: 'level', header: t('level.label'), required: true, options: dropdownOf(choices) },
  ];
  const headers = Object.fromEntries(columns.map((c) => [c.id, c.header]));

  const prepare = (rows: SheetRow[]): PreparedRow[] =>
    rows.map((row) => {
      const check = new RowChecker(common, row.cells, headers);
      const level = Number(check.choice('level', choices, true));
      const parent = parsePath(check.text('parent') ?? '');
      const parsed = createExpenseItemSchema.safeParse({ name: check.text('name', true) ?? '' });
      if (level && parent.length !== level - 1) check.errors.push(t('import.parentMismatch', { column: headers.parent }));
      const errors = [...check.errors, ...(check.errors.length || parsed.success ? [] : zodMessages(parsed.error, headers, common))];
      const run = async () => {
        if (!parsed.success) return;
        const parentId = await resolveParent(parent).catch((error: unknown) => {
          throw error instanceof ParentNotFoundError ? new Error(t('import.parentNotFound', { path: error.message }), { cause: error }) : error;
        });
        await apiClient.post('/expense-items', { name: parsed.data.name, parentId });
      };
      return { rowNumber: row.rowNumber, errors, run: errors.length || !parsed.success ? undefined : run };
    });

  return { filename: 'expense-items', columns, prepare, onImported: () => void client.invalidateQueries({ queryKey: ['expense-items'] }) };
}
