import { CorePermission, type ClientDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Can, usePermissions } from '@/core/permissions/can';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { useListPage } from '@/shared/lib/use-list-page';
import { Button, DataTable, PageHeader, ListToolbar } from '@/shared/ui';
import { useClients } from './api';
import { ClientsDialogs } from './clients-dialogs';
import { ClientRowActions, type ClientDialogState } from './client-row-actions';
import { useClientsImport } from './clients-import';
import { narrowClients, useClientColumns, useClientFilterFields } from './clients-list';

/** Export (what the search and the filter show) and import: each button shows only for the person who holds its key. */
function ClientsExchange({ rows }: { rows: ClientDto[] }) {
  const importing = useClientsImport();
  const { can } = usePermissions();
  const { exportColumns } = useClientColumns();
  return <ExchangeButtons permissions={{ export: CorePermission.ClientsExport, import: CorePermission.ClientsImport }} exporting={{ columns: exportColumns, filename: 'clients', pageRows: rows, total: rows.length, loadAll: async () => rows }} importing={can(CorePermission.ClientsImport) ? importing : undefined} />;
}

/** The clients of the projects in one list: search by name, e-mail or phone, a filter by having projects, table or cards, export and import. A click on a row opens the client's details. */
export function ClientsPage() {
  const { t } = useTranslation('clients');
  const clients = useClients();
  const list = useListPage('clients');
  const fields = useClientFilterFields();
  const { columns } = useClientColumns();
  const [open, setOpen] = useState<ClientDialogState>(null);
  const rows = narrowClients(clients.data, list.term, list.filters.values.hasProjects);
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} actions={<Can permission={CorePermission.ClientsCreate}><Button onClick={() => setOpen({ kind: 'edit', client: null })}><Plus className="size-4" aria-hidden />{t('new')}</Button></Can>} />
      <DataTable<ClientDto>
        listKey="clients"
        caption={t('title')}
        view={list.view}
        toolbar={<ListToolbar listKey="clients" {...list.toolbar({ label: t('searchLabel'), placeholder: t('searchPlaceholder') }, fields)} actions={<ClientsExchange rows={rows ?? []} />} />}
        rows={rows}
        isLoading={clients.isPending}
        error={clients.error}
        rowKey={(c) => c.id}
        onRowClick={(c) => setOpen({ kind: 'details', client: c })}
        actions={(c) => <ClientRowActions client={c} onOpen={setOpen} />}
        columns={columns}
      />
      <ClientsDialogs open={open} setOpen={setOpen} />
    </>
  );
}
