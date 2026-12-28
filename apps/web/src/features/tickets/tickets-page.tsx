import { Can } from '@/core/permissions/can';
import { CorePermission, type TicketGrouping, TicketListItemDto, TicketsPageDto, TicketTab } from '@arweqah-platform/shared';
import { Columns3, Eye, LayoutGrid, LifeBuoy, Plus, Table2, UserRound } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { apiClient } from '@/core/api/api-client';
import { errorMessage } from '@/shared/lib/error-message';
import { useViewMode } from '@/shared/lib/use-view-mode';
import { useListPage } from '@/shared/lib/use-list-page';
import { useServerList } from '@/shared/lib/use-server-list';
import { Alert, Button, DataTable, EmptyState, GroupSelect, ListToolbar, PageHeader, RowAction, SortSelect, ViewSwitch } from '@/shared/ui';
import { useTicketOptions } from './api';
import { archiveScope, ArchiveHeaderButtons, ArchiveSelectedBar, TicketRowArchive, useTicketSelection, type TicketSelection } from './archive/ticket-archive-buttons';
import { TicketBoard } from './board/ticket-board';
import { NewTicketDialog } from './new-ticket/new-ticket-dialog';
import { DEFAULT_TICKET_ORDER, GROUPINGS, groupLabel, orderParams, TICKET_ORDERS, toTicketsQuery, useTicketFilterFields } from './tickets-filters';
import { TicketRowFix } from './problem-fix/problem-fix-row';
import { TicketRowDelete } from './ticket-row-delete';
import { useTicketColumns } from './tickets-columns';
import { useTicketsList } from './use-tickets-list';

const TABS: TicketTab[] = ['mine', 'inbox', 'team'];

/** The tickets I sent; the ones that arrived for me to answer (as assignee, manager, or by my reply scope); and those of the people in my view scope. */
function TabBar({ tab, offered, onChange }: { tab: TicketTab; offered: Record<TicketTab, boolean>; onChange: (tab: TicketTab) => void }) {
  const { t } = useTranslation('tickets');
  return (
    <div role="tablist" aria-label={t('tabsLabel')} className="mb-4 inline-flex rounded-2xl border border-neutral-200 bg-neutral-50 p-1">
      {TABS.filter((x) => offered[x]).map((x) => (
        <button key={x} type="button" role="tab" aria-selected={tab === x} onClick={() => onChange(x)} className={`rounded-xl px-5 py-2 text-sm font-medium transition-colors ${tab === x ? 'bg-white text-link shadow-sm' : 'text-muted hover:text-fg'}`}>
          {t(`tabs.${x}`)}
        </button>
      ))}
    </div>
  );
}

/** In the inbox: one press keeps only what is assigned to me (FR-293). */
function MineToggle({ on, count, onToggle }: { on: boolean; count: number; onToggle: () => void }) {
  const { t } = useTranslation('tickets');
  return (
    <Button variant={on ? 'primary' : 'secondary'} size="sm" aria-pressed={on} data-tour="ticket-mine" onClick={onToggle}>
      <UserRound className="size-4" aria-hidden />
      {t('assignedToMe', { count })}
    </Button>
  );
}

function OrderSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation('tickets');
  const names: Record<(typeof TICKET_ORDERS)[number], string> = { 'activity:desc': t('sort.activityDesc'), 'created:desc': t('sort.createdDesc'), 'created:asc': t('sort.createdAsc'), 'activity:asc': t('sort.activityAsc') };
  return <SortSelect label={t('sort.label')} value={value} onChange={onChange} options={TICKET_ORDERS.map((o) => ({ value: o, label: names[o] }))} />;
}

type TicketsMode = 'table' | 'cards' | 'board';
const BOARD_SIZE = 100;
type TicketParams = Record<string, string | number | boolean | undefined>;

/** The board shows one page of the same search and filters (no paging between columns); a note says when there are more. */
function BoardContent({ params, empty, selection }: { params: TicketParams; empty: ReactNode; selection: TicketSelection }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const query = useQuery({ queryKey: ['tickets', 'board', params], queryFn: () => apiClient.get<TicketsPageDto>('/tickets', { ...params, page: 1, pageSize: BOARD_SIZE }) });
  if (query.error) return <Alert>{errorMessage(tc, query.error)}</Alert>;
  if (!query.data) return <div role="status" aria-label={t('loading')} className="h-24 animate-pulse rounded-2xl bg-neutral-50" />;
  if (query.data.total === 0) return <>{empty}</>;
  return (
    <>
      <TicketBoard tickets={query.data.items} ticked={selection} />
      {query.data.total > query.data.items.length && <p className="mt-3 text-xs text-muted">{t('board.truncated', { shown: query.data.items.length, total: query.data.total })}</p>}
    </>
  );
}

type TicketsTableState = ReturnType<typeof useServerList<TicketListItemDto>>['table'];

function TicketsTable({ mode, tab, archived, groupBy, table, toolbar, empty, selection }: { mode: TicketsMode; tab: TicketTab; archived: boolean; groupBy: TicketGrouping | ''; table: TicketsTableState; toolbar: ReactNode; empty: ReactNode; selection: TicketSelection }) {
  const { t, i18n } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const navigate = useNavigate();
  const columns = useTicketColumns(tab);
  return (
    <DataTable<TicketListItemDto>
      listKey="tickets"
      {...table}
      view={mode === 'cards' ? 'cards' : 'table'}
      caption={archived ? t('archive.caption', { tab: t(`tabs.${tab}`) }) : t(`tabs.${tab}`)}
      toolbar={toolbar}
      rowKey={(x) => x.id}
      selection={archived ? undefined : { selected: selection.selected, onChange: selection.setSelected, selectable: (x) => x.canArchive === true }}
      onRowClick={(x) => navigate(`/tickets/${x.id}`)}
      rowClassName={(x) => (x.status === 'closed' ? 'bg-neutral-50 text-muted' : undefined)}
      actions={(x) => <><RowAction label={tc('actions.view')} icon={Eye} to={`/tickets/${x.id}`} /><TicketRowFix ticket={x} /><TicketRowArchive ticket={x} archived={archived} />{x.canDelete && <Can permission={CorePermission.TicketsDelete}><TicketRowDelete ticket={x} /></Can>}</>}
      groupOf={groupBy ? (x) => groupLabel(x, groupBy, t, i18n.language === 'ar') : undefined}
      empty={empty}
      columns={columns}
    />
  );
}

function TicketsBody({ tab, mode, archived, groupBy, params, list, table, toolbar, selection }: { tab: TicketTab; mode: TicketsMode; archived: boolean; groupBy: TicketGrouping | ''; params: TicketParams; selection: TicketSelection; list: ReturnType<typeof useListPage>; table: TicketsTableState; toolbar: ReactNode }) {
  const { t } = useTranslation('tickets');
  const empty = <EmptyState icon={LifeBuoy} title={list.narrowed ? t('noMatches') : archived ? t('archive.empty') : t(`empty.${tab}`)} description={list.narrowed ? undefined : archived ? t('archive.emptyHint') : t(`emptyHint.${tab}`)} />;
  if (mode !== 'board') return <><ArchiveSelectedBar selection={selection} tab={tab} /><TicketsTable mode={mode} tab={tab} archived={archived} groupBy={groupBy} table={table} toolbar={toolbar} empty={empty} selection={selection} /></>;
  return (
    <div data-tour="main-list" className="rounded-3xl border border-neutral-200 bg-white p-3 shadow-sm shadow-ink/5 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-end gap-3">{toolbar}</div>
      <ArchiveSelectedBar selection={selection} tab={tab} />
      <BoardContent params={params} empty={empty} selection={selection} />
    </div>
  );
}

/** The archive holds closed tickets only, so it has no board (nothing there moves). */
const shownMode = (mode: TicketsMode, archived: boolean): TicketsMode => (archived && mode === 'board' ? 'table' : mode);

function ticketViews(archived: boolean, tc: (key: string) => string) {
  const board = archived ? [] : [{ id: 'board' as const, label: tc('view.board'), icon: Columns3 }];
  return [{ id: 'table' as const, label: tc('view.table'), icon: Table2 }, ...board, { id: 'cards' as const, label: tc('view.cards'), icon: LayoutGrid }];
}

interface ParamsInput {
  tab: TicketTab;
  mineOnly: boolean;
  archived: boolean;
  /** The board has its own columns: it is never grouped. */
  board: boolean;
  groupBy: TicketGrouping | '';
  order: string;
  term: string;
  filters: Parameters<typeof toTicketsQuery>[0];
}

/** What the list asks the API for. */
function ticketParams({ tab, mineOnly, archived, board, groupBy, order, term, filters }: ParamsInput) {
  return { tab, assignedToMe: (tab === 'inbox' && mineOnly) || undefined, archived: archived || undefined, search: term || undefined, groupBy: board ? undefined : groupBy || undefined, ...orderParams(order), ...toTicketsQuery(filters) };
}

function Grouping({ value, onChange }: { value: TicketGrouping | ''; onChange: (value: TicketGrouping | '') => void }) {
  const { t } = useTranslation('tickets');
  return <GroupSelect options={GROUPINGS.map((g) => ({ value: g, label: t(`groupBy.${g}`) }))} value={value} onChange={onChange} />;
}

export function TicketsPage() {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const [tab, setTab] = useState<TicketTab>('mine');
  const [groupBy, setGroupBy] = useState<TicketGrouping | ''>('');
  const [order, setOrder] = useState<string>(DEFAULT_TICKET_ORDER);
  const [creating, setCreating] = useState(false);
  const [archived, setArchived] = useState(false);
  const [mineOnly, setMineOnly] = useState(false);
  const selection = useTicketSelection();
  const [mode, setMode] = useViewMode<TicketsMode>('tickets-mode', { modes: ['table', 'board', 'cards'], phoneDefault: 'cards' });
  const options = useTicketOptions();
  const list = useListPage('tickets');
  const fields = useTicketFilterFields(options.data, list.filters.values);
  const shown = shownMode(mode, archived);
  const params = ticketParams({ tab, mineOnly, archived, board: shown === 'board', groupBy, order, term: list.term, filters: list.filters.values });
  const { table, exchange } = useTicketsList(list, params);
  const switchTab = (next: TicketTab) => {
    setTab(next);
    selection.clear();
    list.setPage(1);
  };
  const views = ticketViews(archived, tc);
  const toggleArchive = () => {
    setArchived((on) => !on);
    selection.clear();
    list.setPage(1);
  };
  const toolbar = (
    <ListToolbar
      listKey="tickets"
      {...list.toolbar({ label: t('searchLabel'), placeholder: t('searchPlaceholder') }, fields, false)}
      actions={<>{shown !== 'board' && <Grouping value={groupBy} onChange={setGroupBy} />}<OrderSelect value={order} onChange={setOrder} />{exchange}<ViewSwitch value={shown} onChange={setMode} choices={views} /></>}
    />
  );
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} actions={<><ArchiveHeaderButtons archived={archived} onToggle={toggleArchive} scope={archiveScope(tab, params)} /><Can permission={CorePermission.TicketsCreate}><Button data-tour="ticket-new" onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden />{t('newTicket')}</Button></Can></>} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <TabBar tab={tab} offered={{ mine: true, inbox: options.data?.hasInbox ?? false, team: options.data?.hasTeam ?? false }} onChange={switchTab} />
        {tab === 'inbox' && <MineToggle on={mineOnly} count={options.data?.assignedToMe ?? 0} onToggle={() => { setMineOnly((v) => !v); selection.clear(); list.setPage(1); }} />}
      </div>
      <TicketsBody selection={selection} tab={tab} mode={shown} archived={archived} groupBy={groupBy} params={params} list={list} table={table} toolbar={toolbar} />
      <NewTicketDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}
