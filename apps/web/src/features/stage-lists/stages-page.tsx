import { CorePermission, type StageListDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Can, usePermissions } from '@/core/permissions/can';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { useListPage } from '@/shared/lib/use-list-page';
import { DataTable, PageHeader, ListToolbar, Button } from '@/shared/ui';
import { useStageLists } from './api';
import { narrowItems, useLinkText, useStageColumns, useStageFilterFields, useStageName } from './stage-list';
import { StageRowActions, type StageDialogState } from './stage-row-actions';
import { groupByStage, StageCard, type StageGroup } from './stage-cards';
import { StagesDialogs } from './stages-dialogs';
import { useStagesImport } from './stages-import';

function StagesExchange({ rows }: { rows: StageListDto[] }) {
  const importing = useStagesImport();
  const { can } = usePermissions();
  const { exportColumns } = useStageColumns();
  return <ExchangeButtons permissions={{ export: CorePermission.StageListsExport, import: CorePermission.StageListsImport }} exporting={{ columns: exportColumns, filename: 'stage-lists', pageRows: rows, total: rows.length, loadAll: async () => rows }} importing={can(CorePermission.StageListsImport) ? importing : undefined} />;
}

/** The items of the five stage lists of a project, in one list: search by name, stage or link, filters by stage and by link kind, table or cards, export and import. A click on a row opens the item. */
export function StagesPage() {
  const { t } = useTranslation('stage-lists');
  const items = useStageLists();
  const list = useListPage('stage-lists', undefined, 'cards');
  const fields = useStageFilterFields();
  const stageName = useStageName();
  const linkText = useLinkText();
  const { columns } = useStageColumns();
  const [open, setOpen] = useState<StageDialogState>(null);
  const rows = narrowItems(items.data, list.term, { stage: list.filters.values.stage, link: list.filters.values.link }, { stageName, linkText });
  const toolbar = <ListToolbar listKey="stage-lists" {...list.toolbar({ label: t('searchLabel'), placeholder: t('searchPlaceholder') }, fields)} actions={<StagesExchange rows={rows ?? []} />} />;
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} actions={<Can permission={CorePermission.StageListsCreate}><Button onClick={() => setOpen({ kind: 'edit', item: null })}><Plus className="size-4" aria-hidden />{t('add')}</Button></Can>} />
      {list.view === 'cards' ? (
        <DataTable<StageGroup> listKey="stage-lists" caption={t('title')} view="cards" cardsClassName="md:grid-cols-2" toolbar={toolbar} rows={rows && groupByStage(rows, list.narrowed)} isLoading={items.isPending} error={items.error} rowKey={(g) => String(g.stage)} columns={[]} renderCard={(g) => <StageCard group={g} onOpen={setOpen} />} />
      ) : (
        <DataTable<StageListDto> listKey="stage-lists" caption={t('title')} view="table" toolbar={toolbar} rows={rows} isLoading={items.isPending} error={items.error} rowKey={(i) => i.id} onRowClick={(i) => setOpen({ kind: 'details', item: i })} actions={(i) => <StageRowActions item={i} onOpen={setOpen} />} columns={columns} />
      )}
      <StagesDialogs open={open} setOpen={setOpen} />
    </>
  );
}
