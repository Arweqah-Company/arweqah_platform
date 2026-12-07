import { CHANGE_STATUSES, type ChangeRequestDto, type ProjectContractPageDto } from '@arweqah-platform/shared';
import { Ban, Check, Eye, Mail, LayoutGrid, PenLine, Plus, Send, Table2, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { errorMessage } from '@/shared/lib/error-message';
import { useListPage } from '@/shared/lib/use-list-page';
import { useViewMode } from '@/shared/lib/use-view-mode';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { Button, ConfirmDialog, DataTable, ListToolbar, RowAction, ViewSwitch, type FilterField } from '@/shared/ui';
import { useContractCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { ChangeDetails } from './change-details';
import { ChangeEmailDialog } from './change-email-dialog';
import { ChangeFormDialog } from './change-form-dialog';
import { useChangeColumns } from './changes-columns';
import { filterChanges } from './payments-model';

type Mode = 'table' | 'cards';
type Open = { kind: 'view' | 'edit' | 'delete' | 'email' | 'cancel'; id: string } | { kind: 'new' } | null;

function RowActions({ projectId, change, setOpen }: { projectId: string; change: ChangeRequestDto; setOpen: (o: Open) => void }) {
  const { t } = useTranslation('projects');
  const { t: tg } = useTranslation();
  const call = useContractCall(projectId);
  const { can } = useProjectKeys(projectId);
  const draft = change.status === 'draft';
  const sent = change.status === 'sent';
  const run = async (path: string, done: string) => {
    try {
      await call.mutateAsync({ path: `/changes/${change.id}${path}`, method: 'post' });
      toast.success(t(done));
    } catch (error) {
      toast.error(errorMessage(tg, error));
    }
  };
  const items = [
    { on: draft && can(PROJECT_KEYS.chgCreate), label: tg('actions.edit'), icon: PenLine, go: () => setOpen({ kind: 'edit', id: change.id }) },
    { on: draft && can(PROJECT_KEYS.chgSend), label: t('payments.change.send'), icon: Send, go: () => run('/send', 'payments.change.sent') },
    { on: sent && can(PROJECT_KEYS.chgApprove), label: t('payments.change.approve'), icon: Check, go: () => run('/approve', 'payments.change.approved') },
    { on: sent && can(PROJECT_KEYS.chgReject), label: t('payments.change.reject'), icon: X, go: () => run('/reject', 'payments.change.rejected') },
    { on: !draft && can(PROJECT_KEYS.chgEmail), label: t('payments.email.open'), icon: Mail, go: () => setOpen({ kind: 'email', id: change.id }) },
    { on: (draft || sent || change.status === 'approved') && can(PROJECT_KEYS.chgCancel), label: t('payments.change.cancel'), icon: Ban, go: () => setOpen({ kind: 'cancel', id: change.id }), danger: true },
    { on: draft && can(PROJECT_KEYS.chgDelete), label: tg('actions.delete'), icon: TrashBin, go: () => setOpen({ kind: 'delete', id: change.id }), danger: true },
  ];
  return (
    <>
      <RowAction label={t('payments.change.open')} icon={Eye} onClick={() => setOpen({ kind: 'view', id: change.id })} />
      {items.filter((i) => i.on).map((i) => <RowAction key={i.label} label={i.label} icon={i.icon} danger={i.danger} onClick={i.go} />)}
    </>
  );
}

function DeleteWindow({ projectId, change, onClose }: { projectId: string; change: ChangeRequestDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tg } = useTranslation();
  const call = useContractCall(projectId);
  const remove = async () => {
    try {
      await call.mutateAsync({ path: `/changes/${change.id}`, method: 'delete' });
      toast.success(t('payments.change.deleted'));
    } catch (error) {
      toast.error(errorMessage(tg, error));
    }
  };
  return <ConfirmDialog open onOpenChange={(o) => !o && onClose()} tone="danger" title={t('payments.change.deleteTitle')} description={t('payments.change.deleteBody', { title: change.title })} confirmLabel={tg('actions.delete')} onConfirm={remove} />;
}

function CancelWindow({ projectId, change, onClose }: { projectId: string; change: ChangeRequestDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tg } = useTranslation();
  const call = useContractCall(projectId);
  const cancel = async () => {
    try {
      await call.mutateAsync({ path: `/changes/${change.id}/cancel`, method: 'post' });
      toast.success(t('payments.change.cancelled'));
    } catch (error) {
      toast.error(errorMessage(tg, error));
    }
  };
  return <ConfirmDialog open onOpenChange={(o) => !o && onClose()} tone="danger" title={t('payments.change.cancelTitle')} description={t('payments.change.cancelBody', { title: change.title })} confirmLabel={t('payments.change.cancel')} onConfirm={cancel} />;
}

/** The window the person opened: new, edit, details or the delete question. */
function Windows({ projectId, page, open, onClose }: { projectId: string; page: ProjectContractPageDto; open: Open; onClose: () => void }) {
  if (!open) return null;
  if (open.kind === 'new') return <ChangeFormDialog projectId={projectId} page={page} change={null} onClose={onClose} />;
  const change = page.changes.find((c) => c.id === open.id);
  if (!change) return null;
  if (open.kind === 'edit') return <ChangeFormDialog projectId={projectId} page={page} change={change} onClose={onClose} />;
  if (open.kind === 'email') return <ChangeEmailDialog projectId={projectId} changeId={change.id} title={change.title} onClose={onClose} />;
  if (open.kind === 'cancel') return <CancelWindow projectId={projectId} change={change} onClose={onClose} />;
  if (open.kind === 'delete') return <DeleteWindow projectId={projectId} change={change} onClose={onClose} />;
  return <ChangeDetails projectId={projectId} change={change} onClose={onClose} />;
}

/** The change requests of the contract: a table or cards with search and filters, the new / edit window, and the actions each status and key allow. */
export function ChangesTable({ projectId, page }: { projectId: string; page: ProjectContractPageDto }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const list = useListPage('project-changes');
  const [mode, setMode] = useViewMode<Mode>('project-changes-mode', { modes: ['table', 'cards'], phoneDefault: 'cards' });
  const [open, setOpen] = useState<Open>(null);
  const { columns, exportColumns } = useChangeColumns();
  const rows = filterChanges(page.changes, { q: list.term, ...list.filters.values });
  const fields: FilterField[] = [
    { id: 'status', label: t('payments.change.status'), type: 'select', options: CHANGE_STATUSES.map((s) => ({ value: s, label: t(`payments.change.statusOf.${s}`) })) },
  ];
  const views = [{ id: 'table' as const, label: t('requests.views.table'), icon: Table2 }, { id: 'cards' as const, label: t('requests.views.cards'), icon: LayoutGrid }];
  const newButton = can(PROJECT_KEYS.chgCreate) && page.contract ? <Button size="sm" data-tour="project-payments-new-change" onClick={() => setOpen({ kind: 'new' })}><Plus className="size-4" aria-hidden />{t('payments.change.new')}</Button> : undefined;
  const toolbar = <ListToolbar {...list.toolbar({ label: t('payments.change.searchLabel'), placeholder: t('payments.change.searchPlaceholder') }, fields, false)} actions={<><ViewSwitch value={mode} onChange={setMode} choices={views} /><ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.payExport }} exporting={{ columns: exportColumns, filename: 'project-changes', pageRows: rows, total: rows.length, loadAll: async () => rows }} />{newButton}</>} />;
  return (
    <>
      <DataTable<ChangeRequestDto> caption={t('payments.change.section')} title={t('payments.change.section')} view={mode} toolbar={toolbar} rows={rows} empty={t('payments.change.empty')} rowKey={(c) => c.id} onRowClick={(c) => setOpen({ kind: 'view', id: c.id })} columns={columns} actions={(c) => <RowActions projectId={projectId} change={c} setOpen={setOpen} />} />
      <Windows projectId={projectId} page={page} open={open} onClose={() => setOpen(null)} />
    </>
  );
}
