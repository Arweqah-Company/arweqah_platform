import { CorePermission, type ProjectDocumentDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Can, usePermissions } from '@/core/permissions/can';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { useListPage } from '@/shared/lib/use-list-page';
import { Button, DataTable, ListToolbar, PageHeader } from '@/shared/ui';
import { SectionChips, useShownRows } from './document-sections';
import { useProjectDocuments } from './api';
import { narrowDocuments, useDocumentColumns, useDocumentFilterFields, useSectionName } from './document-list';
import { DocumentRowActions, type DocumentDialogState } from './document-row-actions';
import { DocumentsDialogs } from './documents-dialogs';
import { useDocumentsImport } from './documents-import';

/** Export (what the search and the filters show) and import: each button shows only for the person who holds its key. */
function DocumentsExchange({ rows }: { rows: ProjectDocumentDto[] }) {
  const importing = useDocumentsImport();
  const { can } = usePermissions();
  const { exportColumns } = useDocumentColumns();
  return <ExchangeButtons permissions={{ export: CorePermission.ProjectDocumentsExport, import: CorePermission.ProjectDocumentsImport }} exporting={{ columns: exportColumns, filename: 'project-documents', pageRows: rows, total: rows.length, loadAll: async () => rows }} importing={can(CorePermission.ProjectDocumentsImport) ? importing : undefined} />;
}

/** The document types uploaded inside every project, in one list: search by name, description or section, filters by section and by required, table or cards, export and import. The section chips above the table filter by main section; the table shows 14 rows and «show more» adds 20. A click on a row opens the type. */
export function DocumentsPage() {
  const { t } = useTranslation('project-documents');
  const documents = useProjectDocuments();
  const list = useListPage('project-documents');
  const fields = useDocumentFilterFields();
  const sectionName = useSectionName();
  const { columns } = useDocumentColumns();
  const [open, setOpen] = useState<DocumentDialogState>(null);
  const narrowed = narrowDocuments(documents.data, list.term, { section: list.filters.values.section, required: list.filters.values.required }, sectionName);
  const { rows, more } = useShownRows(narrowed, JSON.stringify([list.term, list.filters.values]));
  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} actions={<Can permission={CorePermission.ProjectDocumentsCreate}><Button onClick={() => setOpen({ kind: 'edit', document: null })}><Plus className="size-4" aria-hidden />{t('add')}</Button></Can>} />
      <SectionChips documents={documents.data} filters={list.filters} />
      <DataTable<ProjectDocumentDto>
        listKey="project-documents"
        caption={t('title')}
        view={list.view}
        toolbar={<ListToolbar listKey="project-documents" {...list.toolbar({ label: t('searchLabel'), placeholder: t('searchPlaceholder') }, fields)} actions={<DocumentsExchange rows={narrowed ?? []} />} />}
        rows={rows}
        isLoading={documents.isPending}
        error={documents.error}
        rowKey={(d) => d.id}
        onRowClick={(d) => setOpen({ kind: 'details', document: d })}
        actions={(d) => <DocumentRowActions document={d} onOpen={setOpen} />}
        columns={columns}
      />
      {more}
      <DocumentsDialogs open={open} setOpen={setOpen} />
    </>
  );
}
