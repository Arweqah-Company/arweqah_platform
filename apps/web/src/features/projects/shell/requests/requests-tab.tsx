import { PROJECT_REQUEST_ORIGINS, PROJECT_REQUEST_PRIORITIES, PROJECT_REQUEST_TYPES, type ProjectRequestDto } from '@arweqah-platform/shared';
import { Eye, Kanban, LayoutGrid, Plus, Table2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { errorMessage } from '@/shared/lib/error-message';
import { useListPage } from '@/shared/lib/use-list-page';
import { useViewMode } from '@/shared/lib/use-view-mode';
import { Alert, Button, ConfirmDialog, DataTable, ListToolbar, RowAction, ViewSwitch, type FilterField } from '@/shared/ui';
import { useProjectRequests, useRequestCall } from '../../api';
import { useItemTaskColumn } from '../item-tasks';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import type { RequestWindow } from './request-action-bar';
import { RequestBoard } from './request-board';
import { useRequestColumns } from './request-columns';
import { RequestDetails } from './request-details';
import { RequestFormDialog } from './request-form-dialog';
import { filterRequests } from './request-model';
import { RequestPromptDialog } from './request-prompt-dialog';
import { RecordReplyDialog } from './request-record-dialog';

type Mode = 'board' | 'table' | 'cards';
type Open = { kind: 'view'; id: string } | { kind: 'new' } | NonNullable<RequestWindow> | null;

/** The window the person opened: the form, the details, or a question (reason, due date, confirmation). */
function Windows({ projectId, open, rows, setOpen }: { projectId: string; open: Open; rows: ProjectRequestDto[]; setOpen: (o: Open) => void }) {
  const { t } = useTranslation('projects');
  const { t: tg } = useTranslation();
  const call = useRequestCall(projectId);
  const close = () => setOpen(null);
  if (!open) return null;
  if (open.kind === 'new') return <RequestFormDialog projectId={projectId} item={null} onClose={close} />;
  if (open.kind === 'edit') return <RequestFormDialog projectId={projectId} item={open.request} onClose={close} />;
  if (open.kind === 'view') {
    const request = rows.find((r) => r.id === open.id);
    return request ? <RequestDetails projectId={projectId} request={request} onClose={close} onWindow={setOpen} /> : null;
  }
  const request = open.request;
  const send = (path: string, method: 'post' | 'put', build: (v: { reason: string; dueAt?: string }) => unknown) => async (v: { reason: string; dueAt?: string }) => void (await call.mutateAsync({ id: request.id, path, method, body: build(v) }));
  if (open.kind === 'due') return <RequestPromptDialog title={t('requests.changeDue')} reasonLabel={t('requests.dueReasonLabel')} minReason={3} due={request.dueAt} confirmLabel={tg('actions.save')} onClose={close} onSend={send('/due', 'put', (v) => ({ dueAt: v.dueAt, reason: v.reason }))} />;
  if (open.kind === 'accept' || open.kind === 'reject') return <RecordReplyDialog projectId={projectId} request={request} decision={open.kind} onClose={close} />;
  if (open.kind === 'cancel') return <RequestPromptDialog title={t('requests.cancel')} reasonLabel={t('requests.cancelReason')} minReason={0} confirmLabel={t('requests.cancel')} onClose={close} onSend={send('/cancel', 'post', (v) => ({ reason: v.reason }))} />;
  return <DeleteWindow projectId={projectId} request={request} onClose={close} />;
}

function DeleteWindow({ projectId, request, onClose }: { projectId: string; request: ProjectRequestDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tg } = useTranslation();
  const call = useRequestCall(projectId);
  return <ConfirmDialog open onOpenChange={(o) => !o && onClose()} tone="danger" title={t('requests.deleteTitle')} description={t('requests.deleteBody', { title: request.title })} confirmLabel={tg('actions.delete')} onConfirm={async () => { try { await call.mutateAsync({ id: request.id, method: 'delete' }); toast.success(t('requests.deleted')); } catch (error) { toast.error(errorMessage(tg, error)); } }} />;
}

/** The «Requests» tab (team side): approval and information requests between the team and the owner party, as a Kanban board, a table or cards, with search and filters, and the details of each request. */
export function RequestsTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const query = useProjectRequests(projectId);
  const list = useListPage('project-requests');
  const [mode, setMode] = useViewMode<Mode>('project-requests-mode', { modes: ['board', 'table', 'cards'], phoneDefault: 'cards' });
  // A link «view» from the conversations lands on the request's own window, once: it starts open and the mark is taken off the address.
  const [params, setParams] = useSearchParams();
  const wanted = params.get('open');
  const [open, setOpen] = useState<Open>(() => (wanted ? { kind: 'view', id: wanted } : null));
  useEffect(() => {
    if (wanted) setParams((p) => { p.delete('open'); return p; }, { replace: true });
  }, [wanted, setParams]);
  const { columns, exportColumns } = useRequestColumns();
  const tasks = useItemTaskColumn<ProjectRequestDto>(projectId, 'request', (r) => r.title);
  const all = query.data ?? [];
  const rows = filterRequests(all, { q: list.term, ...list.filters.values });
  const fields: FilterField[] = [
    { id: 'origin', label: t('requests.col.direction'), type: 'select', options: PROJECT_REQUEST_ORIGINS.map((o) => ({ value: o, label: t(`requests.direction.${o}`) })) },
    { id: 'priority', label: t('requests.col.priority'), type: 'select', options: PROJECT_REQUEST_PRIORITIES.map((p) => ({ value: p, label: t(`requests.priority.${p}`) })) },
    { id: 'type', label: t('requests.col.type'), type: 'select', options: PROJECT_REQUEST_TYPES.map((x) => ({ value: x, label: t(`requests.type.${x}`) })) },
    { id: 'holder', label: t('requests.holderFilter'), type: 'select', options: [{ value: 'team', label: t('requests.holder.team') }, { value: 'owner', label: t('requests.holder.owner') }, { value: 'none', label: t('requests.step.done') }] },
  ];
  const views = [{ id: 'board' as const, label: t('requests.views.board'), icon: Kanban }, { id: 'table' as const, label: t('requests.views.table'), icon: Table2 }, { id: 'cards' as const, label: t('requests.views.cards'), icon: LayoutGrid }];
  const actions: ReactNode = (
    <>
      <ViewSwitch value={mode} onChange={setMode} choices={views} />
      <ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.reqExport }} exporting={{ columns: exportColumns, filename: 'project-requests', pageRows: rows, total: rows.length, loadAll: async () => rows }} />
    </>
  );
  const toolbar = <ListToolbar {...list.toolbar({ label: t('requests.searchLabel'), placeholder: t('requests.searchPlaceholder') }, fields, false)} actions={actions} />;
  return (
    <section aria-label={t('shell.tab.requests')} className="flex flex-col gap-4" data-tour="project-requests">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-muted">{t('requests.count', { n: rows.length, m: all.length })}</span>
        {can(PROJECT_KEYS.reqCreate) && <Button data-tour="project-requests-new" onClick={() => setOpen({ kind: 'new' })}><Plus className="size-4" aria-hidden />{t('requests.new')}</Button>}
      </div>
      {mode === 'board' ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-3 shadow-sm shadow-ink/5 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-end gap-3">{toolbar}</div>
          {query.error ? <Alert tone="danger">{errorMessage(t, query.error)}</Alert> : <RequestBoard rows={rows} onOpen={(r) => setOpen({ kind: 'view', id: r.id })} />}
          {!query.isPending && rows.length === 0 && <Alert tone="info">{t('requests.empty')}</Alert>}
        </div>
      ) : (
        <DataTable<ProjectRequestDto> caption={t('shell.tab.requests')} view={mode === 'cards' ? 'cards' : 'table'} toolbar={toolbar} rows={query.data ? rows : undefined} empty={t('requests.empty')} isLoading={query.isPending} error={query.error} rowKey={(r) => r.id} onRowClick={(r) => setOpen({ kind: 'view', id: r.id })} actions={(r) => <RowAction label={t('requests.open')} icon={Eye} onClick={() => setOpen({ kind: 'view', id: r.id })} />} columns={[...columns, ...tasks]} />
      )}
      <Windows projectId={projectId} open={open} rows={all} setOpen={setOpen} />
    </section>
  );
}
