import { createProjectDocumentSchema, PROJECT_DOCUMENT_SECTIONS } from '@arweqah-platform/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/api-client';
import { dropdownOf, RowChecker, zodMessages, type Choice } from '@/shared/data-exchange/mapping';
import type { ImportColumn, PreparedRow, SheetRow } from '@/shared/data-exchange/types';
import { useSectionName } from './document-list';

/** Import of document types from a file: the main section (from the list of the eleven), the name, the description and whether it is required. */
export function useDocumentsImport() {
  const { t } = useTranslation('project-documents');
  const { t: common } = useTranslation();
  const client = useQueryClient();
  const sectionName = useSectionName();
  const choices: Choice[] = PROJECT_DOCUMENT_SECTIONS.map((s) => ({ id: String(s.number), labels: [sectionName(s.number), `${String(s.number).padStart(2, '0')} - ${sectionName(s.number)}`, s.ar, s.en, String(s.number).padStart(2, '0'), String(s.number)] }));
  const yesNo = [common('dataExchange.yes'), common('dataExchange.no')];
  const columns: ImportColumn[] = [
    { id: 'section', header: t('section'), required: true, options: dropdownOf(choices) },
    { id: 'name', header: t('name'), required: true },
    { id: 'description', header: t('description') },
    { id: 'required', header: t('required'), options: yesNo },
  ];
  const headers = Object.fromEntries(columns.map((c) => [c.id, c.header]));

  const prepare = (rows: SheetRow[]): PreparedRow[] =>
    rows.map((row) => {
      const check = new RowChecker(common, row.cells, headers);
      const section = check.choice('section', choices, true);
      const input = { mainSection: section === null ? undefined : Number(section), name: check.text('name', true), description: check.text('description'), required: check.yesNo('required') ?? false };
      const parsed = createProjectDocumentSchema.safeParse(input);
      const errors = [...check.errors, ...(check.errors.length || parsed.success ? [] : zodMessages(parsed.error, headers, common))];
      return { rowNumber: row.rowNumber, errors, run: errors.length || !parsed.success ? undefined : async () => { await apiClient.post('/project-documents', parsed.data); } };
    });

  return { filename: 'project-documents', columns, prepare, onImported: () => void client.invalidateQueries({ queryKey: ['project-documents'] }) };
}
