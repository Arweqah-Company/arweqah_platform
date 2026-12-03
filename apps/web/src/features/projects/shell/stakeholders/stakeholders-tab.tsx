import { STAKEHOLDER_ACCESS, type StakeholderDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { formatDateTime } from '@/shared/lib/format-date';
import { useListPage } from '@/shared/lib/use-list-page';
import { Badge, Button, ConfirmDialog, DataTable, DetailsDialog, ListToolbar, type FilterField } from '@/shared/ui';
import { useProject, useStakeholders } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { AccessBadge } from './access-badge';
import { PasswordDialog } from './password-dialog';
import { StakeholderActions } from './stakeholder-actions';
import { useStakeholderColumns } from './stakeholder-columns';
import { useStakeholderActions, type StakeholderOpen } from './use-stakeholder-actions';
import { StakeholderFormDialog } from './stakeholder-form-dialog';

/** The «Stakeholders» tab: the people of the owner party in this project, with search, an access filter, table or cards, export, and the actions each person's state allows. */
export function StakeholdersTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const list = useListPage('project-stakeholders');
  const rows = useStakeholders(projectId, { q: list.term || undefined, ...list.filters.values }, true);
  const project = useProject(projectId);
  const [open, setOpen] = useState<StakeholderOpen>(null);
  const { run, confirm } = useStakeholderActions(projectId, setOpen);
  const { columns, exportColumns } = useStakeholderColumns();
  const data = rows.data ?? [];
  const confirming = open?.kind === 'confirm' ? open : null;
  const filters: FilterField[] = [{ id: 'access', label: t('stake.accessColumn'), type: 'select', options: STAKEHOLDER_ACCESS.map((a) => ({ value: a, label: t(`stake.accessOption.${a}`) })) }];
  const actions = (
    <>
      <ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.stakeExport }} exporting={{ columns: exportColumns, filename: 'stakeholders', pageRows: data, total: data.length, loadAll: async () => data }} />
      {can(PROJECT_KEYS.stakeCreate) && <Button onClick={() => setOpen({ kind: 'form', item: null })}><Plus className="size-4" aria-hidden />{t('stake.add')}</Button>}
    </>
  );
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
      <ConfirmDialog open={!!confirming} onOpenChange={(o) => !o && setOpen(null)} tone={confirming?.action === 'regenerate' ? 'primary' : 'danger'} title={confirming ? t(`stake.confirm.${confirming.action}.title`) : ''} description={confirming ? t(`stake.confirm.${confirming.action}.body`, { name: confirming.item.name }) : ''} confirmLabel={confirming ? t(`stake.confirm.${confirming.action}.action`) : ''} onConfirm={async () => { if (confirming) await confirm(confirming.action, confirming.item); }} />
    </section>
  );
}

/** The window the person opened: the form, the one-time password or the details. */
function StakeholderWindows({ projectId, clientName, open, setOpen }: { projectId: string; clientName: string | null; open: StakeholderOpen; setOpen: (o: StakeholderOpen) => void }) {
  if (open?.kind === 'form') return <StakeholderFormDialog projectId={projectId} client={clientName} item={open.item} onClose={() => setOpen(null)} />;
  if (open?.kind === 'password') return <PasswordDialog result={open.result} onClose={() => setOpen(null)} />;
  if (open?.kind === 'view') return <StakeholderView item={open.item} onClose={() => setOpen(null)} />;
  return null;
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
