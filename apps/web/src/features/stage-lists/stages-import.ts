import { PROJECT_STAGES, upsertStageListSchema } from '@arweqah-platform/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/api-client';
import { dropdownOf, RowChecker, zodMessages, type Choice } from '@/shared/data-exchange/mapping';
import type { ImportColumn, PreparedRow, SheetRow } from '@/shared/data-exchange/types';
import { useStageName } from './stage-list';

/** Import of items from a file: the stage (from the five), the name; the link stays «none» (it is set from the screen). */
export function useStagesImport() {
  const { t } = useTranslation('stage-lists');
  const { t: common } = useTranslation();
  const client = useQueryClient();
  const stageName = useStageName();
  const choices: Choice[] = PROJECT_STAGES.map((s) => ({ id: String(s.number), labels: [stageName(s.number), s.ar, s.en] }));
  const columns: ImportColumn[] = [
    { id: 'stage', header: t('stage'), required: true, options: dropdownOf(choices) },
    { id: 'name', header: t('name'), required: true },
  ];
  const headers = Object.fromEntries(columns.map((c) => [c.id, c.header]));

  const prepare = (rows: SheetRow[]): PreparedRow[] =>
    rows.map((row) => {
      const check = new RowChecker(common, row.cells, headers);
      const stage = check.choice('stage', choices, true);
      const parsed = upsertStageListSchema.safeParse({ stage: stage === null ? undefined : Number(stage), name: check.text('name', true), linkKind: 'none' });
      const errors = [...check.errors, ...(check.errors.length || parsed.success ? [] : zodMessages(parsed.error, headers, common))];
      return { rowNumber: row.rowNumber, errors, run: errors.length || !parsed.success ? undefined : async () => { await apiClient.post('/stage-lists', parsed.data); } };
    });

  return { filename: 'stage-lists', columns, prepare, onImported: () => void client.invalidateQueries({ queryKey: ['stage-lists'] }) };
}
