import { upsertClientSchema } from '@arweqah-platform/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/api-client';
import { flagDuplicates, RowChecker, zodMessages } from '@/shared/data-exchange/mapping';
import type { ImportColumn, PreparedRow, SheetRow } from '@/shared/data-exchange/types';

/** Import of clients from a file: the name (required), the e-mail and the phone. */
export function useClientsImport() {
  const { t } = useTranslation('clients');
  const { t: common } = useTranslation();
  const client = useQueryClient();
  const columns: ImportColumn[] = [
    { id: 'name', header: t('name'), required: true },
    { id: 'email', header: t('email') },
    { id: 'phone', header: t('phone') },
  ];
  const headers = Object.fromEntries(columns.map((c) => [c.id, c.header]));

  const prepare = (rows: SheetRow[]): PreparedRow[] => {
    const duplicates = flagDuplicates(rows.map((r) => ({ rowNumber: r.rowNumber, value: r.cells.name?.trim().toLowerCase() || null })), headers.name as string, common);
    return rows.map((row) => {
      const check = new RowChecker(common, row.cells, headers);
      const input = { name: check.text('name', true), email: check.text('email'), phone: check.text('phone') };
      const parsed = upsertClientSchema.safeParse(input);
      const errors = [...check.errors, ...(check.errors.length || parsed.success ? [] : zodMessages(parsed.error, headers, common)), ...(duplicates.has(row.rowNumber) ? [duplicates.get(row.rowNumber) as string] : [])];
      return { rowNumber: row.rowNumber, errors, run: errors.length || !parsed.success ? undefined : async () => { await apiClient.post('/clients', parsed.data); } };
    });
  };

  return { filename: 'clients', columns, prepare, onImported: () => void client.invalidateQueries({ queryKey: ['clients'] }) };
}
