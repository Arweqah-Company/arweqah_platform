import { STAKEHOLDER_ACCESS, type StakeholderDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { formatDateTime } from '@/shared/lib/format-date';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { useListPage } from '@/shared/lib/use-list-page';
import { Badge, Button, ConfirmDialog, DataTable, DetailsDialog, ListToolbar, type FilterField } from '@/shared/ui';
import { useProject, useStakeholders } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { AccessBadge } from './access-badge';
import { InvitationDialog } from '../owner/invitation-dialog';
import { PasswordDialog } from './password-dialog';
import { StakeholderActions } from './stakeholder-actions';
import { useStakeholdersImport } from './stakeholders-import';
import { useStakeholderColumns } from './stakeholder-columns';
import { useStakeholderActions, type StakeholderOpen } from './use-stakeholder-actions';
import { StakeholderFormDialog } from './stakeholder-form-dialog';

/** The «Stakeholders» tab: the people of the owner party in this project, with search, an access filter, table or cards, export, and the actions each person's state allows. */
export function StakeholdersTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const list = useListPage('project-stakeholders');
  const rows = useStakeholders(projectId, { q: list.term || undefined, ...list.filters.values }, true);
  const project = useProject(projectId);
  const [open, setOpen] = useState<StakeholderOpen>(null);
  const { run, confirm } = useStakeholderActions(projectId, setOpen);
  const { columns, exportColumns } = useStakeholderColumns();
  const data = rows.data ?? [];
  const filters: FilterField[] = [{ id: 'access', label: t('stake.accessColumn'), type: 'select', options: STAKEHOLDER_ACCESS.map((a) => ({ value: a, label: t(`stake.accessOption.${a}`) })) }];
  const actions = <ToolbarActions projectId={projectId} rows={data} exportColumns={exportColumns} onAdd={() => setOpen({ kind: 'form', item: null })} />;
  return (
    <section aria-label={t('shell.tab.stake')} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{t('stake.description')}</p>
        <Badge tone="neutral">{t('stake.count', { n: data.length })}</Badge>
      </div>
      <DataTable<StakeholderDto>
        caption={t('shell.tab.stake')}
        view={list.view}
        toolbar={<ListToolbar {...list.toolbar({ label: t('stake.searchLabel'), placeholder: t('stake.searchPlaceholder') }, filters)} actions={actions} />}
        rows={rows.data}
        empty={t('stake.empty')}
        isLoading={rows.isPending}
        error={rows.error}
        rowKey={(s) => s.id}
        onRowClick={(s) => setOpen({ kind: 'view', item: s })}
        actions={(s) => <StakeholderActions projectId={projectId} item={s} run={run} />}
        columns={columns}
      />
      <StakeholderWindows projectId={projectId} clientName={project.data?.client?.name ?? null} open={open} setOpen={setOpen} />
      <ConfirmWindow open={open} setOpen={setOpen} confirm={confirm} />
    </section>
  );
}

/** The window the person opened: the form, the one-time password or the details. */
function StakeholderWindows({ projectId, clientName, open, setOpen }: { projectId: string; clientName: string | null; open: StakeholderOpen; setOpen: (o: StakeholderOpen) => void }) {
  if (open?.kind === 'form') return <StakeholderFormDialog projectId={projectId} client={clientName} item={open.item} onClose={() => setOpen(null)} />;
  if (open?.kind === 'password') return <PasswordDialog result={open.result} onClose={() => setOpen(null)} />;
  if (open?.kind === 'invite') return <InvitationDialog projectId={projectId} initial={[open.item.id]} onClose={() => setOpen(null)} />;
  if (open?.kind === 'view') return <StakeholderView item={open.item} onClose={() => setOpen(null)} />;
  return null;
}

function StakeholderView({ item, onClose }: { item: StakeholderDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <DetailsDialog
      title={item.name}
      rows={[
        [t('stake.accessColumn'), <AccessBadge access={item.access} locked={item.locked} />],
        [t('stake.email'), <span dir="ltr">{item.email}</span>],
        [t('stake.phone'), item.phone ? <span dir="ltr">{item.phone}</span> : null],
        [t('stake.lastLogin'), item.lastLoginAt ? <span dir="ltr">{formatDateTime(item.lastLoginAt)}</span> : null],
      ]}
      onClose={onClose}
    />
  );
}

function ToolbarActions({ projectId, rows, exportColumns, onAdd }: { projectId: string; rows: StakeholderDto[]; exportColumns: ExportColumn<StakeholderDto>[]; onAdd: () => void }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const importing = useStakeholdersImport(projectId);
  return (
    <>
      <ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.stakeExport, import: PROJECT_KEYS.stakeImport }} importing={importing} exporting={{ columns: exportColumns, filename: 'stakeholders', pageRows: rows, total: rows.length, loadAll: async () => rows }} />
      {can(PROJECT_KEYS.stakeCreate) && <Button onClick={onAdd}><Plus className="size-4" aria-hidden />{t('stake.add')}</Button>}
    </>
  );
}

/** Delete, withdraw access and regenerate the password each ask first. */
function ConfirmWindow({ open, setOpen, confirm }: { open: StakeholderOpen; setOpen: (o: StakeholderOpen) => void; confirm: (action: 'delete' | 'revoke' | 'regenerate', item: StakeholderDto) => Promise<void> }) {
  const { t } = useTranslation('projects');
  const confirming = open?.kind === 'confirm' ? open : null;
  const text = (part: string) => (confirming ? t(`stake.confirm.${confirming.action}.${part}`, { name: confirming.item.name }) : '');
  return <ConfirmDialog open={!!confirming} onOpenChange={(o) => !o && setOpen(null)} tone={confirming?.action === 'regenerate' ? 'primary' : 'danger'} title={text('title')} description={text('body')} confirmLabel={text('action')} onConfirm={async () => { if (confirming) await confirm(confirming.action, confirming.item); }} />;
}
