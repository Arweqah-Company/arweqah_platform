import { STAKEHOLDER_ACCESS, type StakeholderDto, type StakeholderPasswordDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDateTime } from '@/shared/lib/format-date';
import { useListPage } from '@/shared/lib/use-list-page';
import { Avatar, Badge, Button, ConfirmDialog, DataTable, DetailsDialog, ListToolbar, type Column } from '@/shared/ui';
import { useDeleteStakeholder, useGrantAccess, useProject, useRegeneratePassword, useRevokeAccess, useStakeholders } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { AccessBadge } from './access-badge';
import { PasswordDialog } from './password-dialog';
import { StakeholderActions, type StakeholderAction } from './stakeholder-actions';
import { StakeholderFormDialog } from './stakeholder-form-dialog';

type Open = { kind: 'form'; item: StakeholderDto | null } | { kind: 'view'; item: StakeholderDto } | { kind: 'confirm'; action: 'delete' | 'revoke' | 'regenerate'; item: StakeholderDto } | { kind: 'password'; result: StakeholderPasswordDto } | null;

/** The «Stakeholders» tab: the people of the owner party in this project, with search, an access filter, table or cards, export, and the actions each person's state allows. */
export function StakeholdersTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const list = useListPage('project-stakeholders');
  const rows = useStakeholders(projectId, { q: list.term || undefined, ...list.filters.values }, true);
  const project = useProject(projectId);
  const [open, setOpen] = useState<Open>(null);
  const del = useDeleteStakeholder(projectId);
  const grant = useGrantAccess(projectId);
  const regen = useRegeneratePassword(projectId);
  const revoke = useRevokeAccess(projectId);
  const attempt = async (job: () => Promise<unknown>, done: string) => {
    try {
      await job();
      toast.success(done);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const run = async (action: StakeholderAction, item: StakeholderDto) => {
    if (action === 'view') setOpen({ kind: 'view', item });
    else if (action === 'edit') setOpen({ kind: 'form', item });
    else if (action === 'grant') {
      try {
        setOpen({ kind: 'password', result: await grant.mutateAsync(item.id) });
      } catch (error) {
        toast.error(errorMessage(tc, error));
      }
    } else setOpen({ kind: 'confirm', action, item });
  };
  const confirm = async () => {
    if (open?.kind !== 'confirm') return;
    const { action, item } = open;
    setOpen(null);
    if (action === 'delete') await attempt(() => del.mutateAsync(item.id), t('stake.deleted'));
    else if (action === 'revoke') await attempt(() => revoke.mutateAsync(item.id), t('stake.revoked'));
    else {
      try {
        setOpen({ kind: 'password', result: await regen.mutateAsync(item.id) });
      } catch (error) {
        toast.error(errorMessage(tc, error));
      }
    }
  };
  const columns: Column<StakeholderDto>[] = [
    { id: 'name', header: t('stake.name'), cell: (s) => <span className="flex items-center gap-2"><Avatar name={s.name} size="sm" /><b>{s.name}</b></span> },
    { id: 'email', header: t('stake.email'), cell: (s) => <span dir="ltr">{s.email}</span> },
    { id: 'phone', header: t('stake.phone'), cell: (s) => <span dir="ltr">{s.phone ?? '—'}</span> },
    { id: 'access', header: t('stake.accessColumn'), cell: (s) => <AccessBadge access={s.access} /> },
    { id: 'last', header: t('stake.lastLogin'), cell: (s) => <span dir="ltr" className="text-sm">{s.lastLoginAt ? formatDateTime(s.lastLoginAt) : '—'}</span> },
  ];
  const exportColumns: ExportColumn<StakeholderDto>[] = [
    { id: 'name', header: t('stake.name'), value: (s) => s.name },
    { id: 'email', header: t('stake.email'), value: (s) => s.email },
    { id: 'phone', header: t('stake.phone'), value: (s) => s.phone ?? '' },
    { id: 'access', header: t('stake.accessColumn'), value: (s) => t(`stake.accessOption.${s.access}`) },
    { id: 'last', header: t('stake.lastLogin'), value: (s) => (s.lastLoginAt ? formatDateTime(s.lastLoginAt) : '') },
  ];
  const data = rows.data ?? [];
  return (
    <section aria-label={t('shell.tab.stake')} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{t('stake.description')}</p>
        <Badge tone="neutral">{t('stake.count', { n: data.length })}</Badge>
      </div>
      <DataTable<StakeholderDto>
        caption={t('shell.tab.stake')}
        view={list.view}
        toolbar={<ListToolbar {...list.toolbar({ label: t('stake.searchLabel'), placeholder: t('stake.searchPlaceholder') }, [{ id: 'access', label: t('stake.accessColumn'), type: 'select', options: STAKEHOLDER_ACCESS.map((a) => ({ value: a, label: t(`stake.accessOption.${a}`) })) }])} actions={<><ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.stakeExport }} exporting={{ columns: exportColumns, filename: 'stakeholders', pageRows: data, total: data.length, loadAll: async () => data }} />{can(PROJECT_KEYS.stakeCreate) && <Button onClick={() => setOpen({ kind: 'form', item: null })}><Plus className="size-4" aria-hidden />{t('stake.add')}</Button>}</>} />}
        rows={rows.data}
        empty={t('stake.empty')}
        isLoading={rows.isPending}
        error={rows.error}
        rowKey={(s) => s.id}
        onRowClick={(s) => setOpen({ kind: 'view', item: s })}
        actions={(s) => <StakeholderActions projectId={projectId} item={s} run={run} />}
        columns={columns}
      />
      {open?.kind === 'form' && <StakeholderFormDialog projectId={projectId} client={project.data?.client?.name ?? null} item={open.item} onClose={() => setOpen(null)} />}
      {open?.kind === 'password' && <PasswordDialog result={open.result} onClose={() => setOpen(null)} />}
      {open?.kind === 'view' && <StakeholderView item={open.item} onClose={() => setOpen(null)} />}
      <ConfirmDialog open={open?.kind === 'confirm'} onOpenChange={(o) => !o && setOpen(null)} tone={open?.kind === 'confirm' && open.action === 'regenerate' ? 'primary' : 'danger'} title={open?.kind === 'confirm' ? t(`stake.confirm.${open.action}.title`) : ''} description={open?.kind === 'confirm' ? t(`stake.confirm.${open.action}.body`, { name: open.item.name }) : ''} confirmLabel={open?.kind === 'confirm' ? t(`stake.confirm.${open.action}.action`) : ''} onConfirm={confirm} />
    </section>
  );
}

function StakeholderView({ item, onClose }: { item: StakeholderDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <DetailsDialog
      title={item.name}
      rows={[
        [t('stake.accessColumn'), <AccessBadge access={item.access} />],
        [t('stake.email'), <span dir="ltr">{item.email}</span>],
        [t('stake.phone'), item.phone ? <span dir="ltr">{item.phone}</span> : null],
        [t('stake.lastLogin'), item.lastLoginAt ? <span dir="ltr">{formatDateTime(item.lastLoginAt)}</span> : null],
      ]}
      onClose={onClose}
    />
  );
}
