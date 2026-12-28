import { CorePermission, type TaskHoursOptionsDto, type TaskHoursPageDto, type TaskHoursRowDto } from '@arweqah-platform/shared';
import { useQuery } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/api-client';
import { usePermissions } from '@/core/permissions/can';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { formatNumber } from '@/shared/lib/format-number';
import { useListPage } from '@/shared/lib/use-list-page';
import { useServerList } from '@/shared/lib/use-server-list';
import { DataTable, ListToolbar, PageHeader, RowAction, Tabs, tabId } from '@/shared/ui';
import { TimeDialog } from '../details/time-dialog';
import { useHoursColumns, useHoursExportColumns, toHours } from './hours-columns';
import { useHoursFilterFields } from './hours-fields';
import { MonthView } from './month-view';
import { WeekView } from './week-view';

function useHoursList() {
  const list = useListPage('task-hours');
  const options = useQuery({ queryKey: ['tasks', 'hours-options'], queryFn: () => apiClient.get<TaskHoursOptionsDto>('/tasks/hours/options') });
  const fields = useHoursFilterFields(options.data);
  const params = { search: list.term || undefined, ...Object.fromEntries(Object.entries(list.filters.values).filter(([, v]) => v)) };
  const server = useServerList<TaskHoursRowDto>('tasks', '/tasks/hours', list, params);
  return { list, fields, ...server };
}

/** Every task with its hours. Whose tasks show follows the person's `tasks.hours_view` scope. */
function AllTasks() {
  const { t } = useTranslation('tasks');
  const { list, fields, table, query, loadAll } = useHoursList();
  const columns = useHoursColumns();
  const exportColumns = useHoursExportColumns();
  const [logging, setLogging] = useState<string | null>(null);
  const { can } = usePermissions();
  const rows = table.rows ?? [];
  const sum = (query.data as TaskHoursPageDto | undefined)?.periodMinutes ?? 0;
  const exchange = <ExchangeButtons permissions={{ export: CorePermission.TasksHoursExport }} exporting={{ columns: exportColumns, filename: 'working-hours', pageRows: rows, total: table.page?.total ?? rows.length, loadAll }} />;
  return (
    <>
      <p role="status" className="mb-3 text-sm font-bold">{t('hours.sum', { hours: formatNumber(toHours(sum)) })}</p>
      <DataTable
        {...table}
        listKey="task-hours"
        caption={t('hours.title')}
        columns={columns}
        rowKey={(x) => x.id}
        empty={t('hours.empty')}
        toolbar={<ListToolbar listKey="task-hours" {...list.toolbar({ label: t('hours.search'), placeholder: t('hours.search') }, fields)} actions={exchange} />}
        actions={(x) => x.canLogTime && can(CorePermission.TasksLogTime) && <RowAction label={t('hours.log', { task: x.title })} icon={Clock} onClick={() => setLogging(x.id)} />}
      />
      {logging && <TimeDialog taskId={logging} onClose={() => setLogging(null)} />}
    </>
  );
}

type View = 'week' | 'calendar' | 'all';
const PANEL = 'hours-panel';

/** My week, my calendar, and the list of every task in reach; time added in any of them is logged on the task itself (FR-301). */
export function HoursPage() {
  const { t } = useTranslation('tasks');
  const [view, setView] = useState<View>('week');
  const tabs = (['week', 'calendar', 'all'] as const).map((id) => ({ id, label: t(`hours.tabs.${id}`) }));
  return (
    <>
      <PageHeader title={t('hours.title')} description={t('hours.description')} />
      <Tabs tabs={tabs} value={view} onChange={setView} label={t('hours.tabs.label')} panelId={PANEL} />
      <div role="tabpanel" id={PANEL} aria-labelledby={tabId(view)}>
        {view === 'week' && <WeekView />}
        {view === 'calendar' && <MonthView />}
        {view === 'all' && <AllTasks />}
      </div>
    </>
  );
}
