import { RECORD_TYPES, type RecordRowDto, type RecordType, type WritableRecordType } from '@arweqah-platform/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { errorMessage } from '@/shared/lib/error-message';
import { useListPage } from '@/shared/lib/use-list-page';
import { Badge, Button, ConfirmDialog, DataTable, ListToolbar, type FilterField } from '@/shared/ui';
import { useProjectTeam } from '../../api';
import { useDeleteRecord, useRecord, useRecords } from '../../records-api';
import { ItemTasksSummary, useItemTaskColumn } from '../item-tasks';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { OpenActionsTable } from './open-actions-table';
import { useStakeholdersImport } from '../stakeholders/stakeholders-import';
import { RecordCard } from './record-cards';
import { useRecordColumns } from './record-columns';
import { RecordFormDialog } from './record-form-dialog';
import { RecordViewDialog } from './record-view-dialog';
import { ALL_STATUSES, recordKey } from './records-model';

type Window = { kind: 'add' } | { kind: 'view'; id: string } | { kind: 'edit'; id: string } | { kind: 'delete'; row: RecordRowDto };

/** A filter for every attribute a person narrows by: the kind, the status and the owner. */
function useRecordFilters(projectId: string, readable: RecordType[]): FilterField[] {
  const types = readable.length ? readable : [...RECORD_TYPES];
  const { t, i18n } = useTranslation('projects');
  const team = useProjectTeam(projectId, true);
  const owners = (team.data?.members ?? []).map((m) => ({ value: m.userId, label: (i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr }));
  return [
    { id: 'type', label: t('records.typeColumn'), type: 'select', options: types.map((x) => ({ value: x, label: t(`records.type.${x}`) })) },
    { id: 'status', label: t('records.state'), type: 'select', options: ALL_STATUSES.map((s) => ({ value: s, label: t(`records.status.${s}`) })) },
    { id: 'owner', label: t('records.owner'), type: 'select', options: owners },
  ];
}

function DeleteRecord({ projectId, row, onClose }: { projectId: string; row: RecordRowDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const remove = useDeleteRecord(projectId);
  const drop = async () => {
    try {
      await remove.mutateAsync(row.id);
      toast.success(t('records.deleted'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return <ConfirmDialog open onOpenChange={(o) => !o && onClose()} tone="danger" title={t('records.confirmDelete', { title: row.title })} confirmLabel={tc('actions.delete')} onConfirm={drop} />;
}

/** The edit form opens once the record's own fields are read. */
function EditRecord({ projectId, id, canShare, onClose }: { projectId: string; id: string; canShare: boolean; onClose: () => void }) {
  const record = useRecord(projectId, id);
  return record.data ? <RecordFormDialog projectId={projectId} item={record.data} types={[record.data.type as WritableRecordType]} canShare={canShare} onClose={onClose} /> : null;
}

/** The open window of the tab (add, view, edit, delete). */
function Windows({ projectId, open, setOpen, types }: { projectId: string; open: Window | null; setOpen: (w: Window | null) => void; types: RecordType[] }) {
  const { can } = useProjectKeys(projectId);
  const close = () => setOpen(null);
  if (!open) return null;
  const writable = types.filter((x) => can(recordKey(x, 'create'))) as WritableRecordType[];
  if (open.kind === 'add') return <RecordFormDialog projectId={projectId} item={null} types={writable} canShare={can(PROJECT_KEYS.recordShare)} onClose={close} />;
  if (open.kind === 'edit') return <EditRecord projectId={projectId} id={open.id} canShare={can(PROJECT_KEYS.recordShare)} onClose={close} />;
  if (open.kind === 'delete') return <DeleteRecord projectId={projectId} row={open.row} onClose={close} />;
  return <RecordViewDialog projectId={projectId} id={open.id} onEdit={(item) => setOpen({ kind: 'edit', id: item.id })} onClose={close} />;
}

interface ActionsProps { projectId: string; can: (key: string) => boolean; types: RecordType[]; rows: RecordRowDto[]; exportColumns: ExportColumn<RecordRowDto>[]; onAdd: () => void }

/** Export (by its key) and «Add a record» (shown when a create key of any kind is held). */
function ListActions({ projectId, can, types, rows, exportColumns, onAdd }: ActionsProps) {
  const { t } = useTranslation('projects');
  const client = useQueryClient();
  const people = useStakeholdersImport(projectId);
  const importing = { ...people, onImported: () => { people.onImported(); void client.invalidateQueries({ queryKey: ['projects', 'records', projectId] }); } };
  const canAdd = types.some((x) => can(recordKey(x, 'create')));
  return (
    <>
      <ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.recordExport, import: PROJECT_KEYS.stakeImport }} importing={types.includes('stake') ? importing : undefined} exporting={{ columns: exportColumns, filename: 'records', pageRows: rows, total: rows.length, loadAll: async () => rows }} />
      {canAdd && <Button data-tour="project-records-new" onClick={onAdd}><Plus className="size-4" aria-hidden />{t('records.add')}</Button>}
    </>
  );
}

/** The «Records» tab: one list of every kind of record the caller may read (search, kind, status and owner filters, table or cards, export) with the add, edit and delete of each kind by its own key. */
export function RecordsTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const [params, setParams] = useSearchParams();
  // A link «open the item» (from a conversation, or a notice) lands on the item's own window, once: the window starts open and the mark is taken off the address.
  const [open, setOpen] = useState<Window | null>(() => (params.get('open') ? { kind: 'view', id: params.get('open') as string } : null));
  const wanted = params.get('open');
  useEffect(() => {
    if (wanted) setParams((p) => { p.delete('open'); return p; }, { replace: true });
  }, [wanted, setParams]);
  const list = useListPage('project-records');
  const data = useRecords(projectId, { search: list.term || undefined, ...list.filters.values });
  const types = data.data?.types ?? [];
  const filters = useRecordFilters(projectId, types);
  const rows = data.data?.rows ?? [];
  const { columns, exportColumns } = useRecordColumns({ can, onEdit: (r) => setOpen({ kind: 'edit', id: r.id }), onDelete: (row) => setOpen({ kind: 'delete', row }) });
  const tasks = useItemTaskColumn<RecordRowDto>(projectId, 'record', (r) => r.title);
  const actions = <ListActions projectId={projectId} can={can} types={types} rows={rows} exportColumns={exportColumns} onAdd={() => setOpen({ kind: 'add' })} />;
  return (
    <section aria-label={t('shell.tab.records')} className="flex flex-col gap-4" data-tour="project-records">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{t('records.description')}</p>
        <Badge tone="neutral">{t('records.count', { n: rows.length })}</Badge>
      </div>
      <DataTable<RecordRowDto>
        caption={t('shell.tab.records')}
        view={list.view}
        toolbar={<ListToolbar {...list.toolbar({ label: t('records.searchLabel'), placeholder: t('records.searchPlaceholder') }, filters)} actions={actions} />}
        rows={data.data?.rows}
        empty={list.narrowed ? t('records.emptySearch') : t('records.empty')}
        isLoading={data.isPending}
        error={data.error}
        rowKey={(r) => r.id}
        onRowClick={(r) => setOpen({ kind: 'view', id: r.id })}
        columns={[...columns.slice(0, -1), ...tasks, ...columns.slice(-1)]}
        renderCard={(r) => <RecordCard row={r} footer={<ItemTasksSummary projectId={projectId} kind="record" id={r.id} title={r.title} />} />}
      />
      <OpenActionsTable projectId={projectId} rows={data.data?.openActions ?? []} canComplete={can(recordKey('meet', 'edit'))} />
      <Windows projectId={projectId} open={open} setOpen={setOpen} types={types} />
    </section>
  );
}
