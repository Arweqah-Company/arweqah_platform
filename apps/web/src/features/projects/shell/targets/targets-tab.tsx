import { TARGET_KINDS, type TargetRowDto, type TargetsDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { useListPage } from '@/shared/lib/use-list-page';
import { Badge, Button, DataTable, ListToolbar, type FilterField } from '@/shared/ui';
import { useProjectTeam } from '../../api';
import { useTargets } from '../../targets-api';
import { ItemTasksSummary, useItemTaskColumn } from '../item-tasks';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { TargetCards } from './target-cards';
import { useTargetColumns } from './target-columns';
import { TargetFormDialog } from './target-form-dialog';
import { TargetPage } from './target-page';

/** The «Targets» tab: the list of the project's targets (search, kind filter, table or cards, export) and, when one is opened, its page. */
export function TargetsTab({ projectId }: { projectId: string }) {
  const [params, setParams] = useSearchParams();
  const openId = params.get('target');
  const [adding, setAdding] = useState(false);
  const list = useListPage('project-targets');
  const data = useTargets(projectId, { search: list.term || undefined, ...list.filters.values });
  const open = (id: string | null) => setParams((p) => { const next = new URLSearchParams(p); if (id) next.set('target', id); else next.delete('target'); return next; });
  if (openId) return <TargetPage projectId={projectId} targetId={openId} units={data.data?.units ?? []} onBack={() => open(null)} />;
  return <TargetsList projectId={projectId} list={list} data={data} onOpen={open} adding={adding} setAdding={setAdding} />;
}

/** A filter for every attribute a person narrows by: the kind, the owner and whether the target value is reached. */
function useTargetFilters(projectId: string): FilterField[] {
  const { t, i18n } = useTranslation('projects');
  const team = useProjectTeam(projectId, true);
  const owners = (team.data?.members ?? []).map((m) => ({ value: m.userId, label: (i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr }));
  return [
    { id: 'kind', label: t('targets.kindColumn'), type: 'select', options: TARGET_KINDS.map((k) => ({ value: k, label: t(`targets.kind.${k}`) })) },
    { id: 'owner', label: t('targets.owner'), type: 'select', options: owners },
    { id: 'reached', label: t('targets.reachedFilter'), type: 'select', options: [{ value: 'yes', label: t('targets.reached.yes') }, { value: 'no', label: t('targets.reached.no') }] },
  ];
}

type ListProps = { projectId: string; list: ReturnType<typeof useListPage>; data: ReturnType<typeof useTargets>; onOpen: (id: string) => void; adding: boolean; setAdding: (v: boolean) => void };

function TargetsList({ projectId, list, data, onOpen, adding, setAdding }: ListProps) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const { columns, exportColumns } = useTargetColumns();
  const rows = data.data?.rows ?? [];
  const filters = useTargetFilters(projectId);
  const tasks = useItemTaskColumn<TargetRowDto>(projectId, 'target', (r) => r.name);
  const actions = (
    <>
      <ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.targetExport }} exporting={{ columns: exportColumns, filename: 'targets', pageRows: rows, total: rows.length, loadAll: async () => rows }} />
      {can(PROJECT_KEYS.targetCreate) && <Button data-tour="project-targets-new" onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />{t('targets.add')}</Button>}
    </>
  );
  return (
    <section aria-label={t('shell.tab.targets')} className="flex flex-col gap-4" data-tour="project-targets">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{t('targets.description')}</p>
        <Badge tone="neutral">{t('targets.count', { n: rows.length })}</Badge>
      </div>
      <DataTable<TargetRowDto>
        caption={t('shell.tab.targets')}
        view={list.view}
        toolbar={<ListToolbar {...list.toolbar({ label: t('targets.searchLabel'), placeholder: t('targets.searchPlaceholder') }, filters)} actions={actions} />}
        rows={data.data?.rows}
        empty={list.narrowed ? t('targets.emptySearch') : t('targets.empty')}
        isLoading={data.isPending}
        error={data.error}
        rowKey={(r) => r.id}
        onRowClick={(r) => onOpen(r.id)}
        columns={[...columns, ...tasks]}
        renderCard={(r) => <TargetCards row={r} footer={<ItemTasksSummary projectId={projectId} kind="target" id={r.id} title={r.name} />} />}
      />
      {adding && <AddTarget projectId={projectId} data={data.data} onClose={() => setAdding(false)} onOpen={onOpen} />}
    </section>
  );
}

/** The «Add a target» window; on save the new target's page opens. */
function AddTarget({ projectId, data, onClose, onOpen }: { projectId: string; data: TargetsDto | undefined; onClose: () => void; onOpen: (id: string) => void }) {
  return <TargetFormDialog projectId={projectId} item={null} units={data?.units ?? []} onClose={onClose} onSaved={(saved) => { onClose(); onOpen(saved.id); }} />;
}
