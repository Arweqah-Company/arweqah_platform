import { stakeholderSchema } from '@arweqah-platform/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/api-client';
import { flagDuplicates, RowChecker, zodMessages } from '@/shared/data-exchange/mapping';
import type { ImportColumn, PreparedRow, SheetRow } from '@/shared/data-exchange/types';

/** Import of stakeholders from a file into one project: the name and the e-mail (both required) and the phone. A repeated e-mail in the file, or one already in the project, is refused row by row. */
export function useStakeholdersImport(projectId: string) {
  const { t } = useTranslation('projects');
  const { t: common } = useTranslation();
  const client = useQueryClient();
  const columns: ImportColumn[] = [
    { id: 'name', header: t('stake.name'), required: true },
    { id: 'email', header: t('stake.email'), required: true },
    { id: 'phone', header: t('stake.phone') },
  ];
  const headers = Object.fromEntries(columns.map((c) => [c.id, c.header]));
  const prepare = (rows: SheetRow[]): PreparedRow[] => {
    const duplicates = flagDuplicates(rows.map((r) => ({ rowNumber: r.rowNumber, value: r.cells.email?.trim().toLowerCase() || null })), headers.email as string, common);
    return rows.map((row) => {
      const check = new RowChecker(common, row.cells, headers);
      const parsed = stakeholderSchema.safeParse({ name: check.text('name', true), email: check.text('email', true), phone: check.text('phone') });
      const errors = [...check.errors, ...(check.errors.length || parsed.success ? [] : zodMessages(parsed.error, headers, common)), ...(duplicates.has(row.rowNumber) ? [duplicates.get(row.rowNumber) as string] : [])];
      return { rowNumber: row.rowNumber, errors, run: errors.length || !parsed.success ? undefined : async () => { await apiClient.post(`/projects/${projectId}/stakeholders`, parsed.data); } };
    });
  };
  return { filename: 'stakeholders', columns, prepare, onImported: () => void Promise.all([client.invalidateQueries({ queryKey: ['projects', 'stakeholders', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]) };
}
