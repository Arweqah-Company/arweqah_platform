import { CorePermission, riyadhToday, TASK_LINK_KINDS, type TaskCalendarRowDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { usePermissions } from '@/core/permissions/can';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { matchesText } from '@/shared/lib/text-match';
import { Alert, ListCard, SearchInput, Select } from '@/shared/ui';
import { useTaskCalendar } from '../api';
import { clockText } from '../details/time-rules';
import { linkText } from '../link-text';
import { toHours } from './hours-columns';
import { PeriodBar } from './period-bar';
import { WeekCell } from './week-cell';
import { addDays, ltr, useWeekdays, weekdayOf, weekStart } from './week-days';

const sumOf = (rows: TaskCalendarRowDto[], days: string[]) => rows.reduce((all, r) => all + days.reduce((s, d) => s + (r.days[d] ?? 0), 0), 0);

/** Sunday to Thursday, and Friday or Saturday only when there is time on them. */
const shownDays = (start: string, rows: TaskCalendarRowDto[]) => Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => weekdayOf(d) < 5 || rows.some((r) => r.days[d]));

function Row({ task, days, today }: { task: TaskCalendarRowDto; days: string[]; today: string }) {
  const mayLog = usePermissions().can(CorePermission.TasksLogTime) && task.canLogTime;
  return (
    <tr className="border-b border-neutral-200/70 transition-colors duration-150 hover:bg-neutral-50/70">
      <th scope="row" className="min-w-52 p-3 text-start font-normal">
        {task.canOpen ? <Link to={`/tasks/${task.id}`} className="font-medium hover:underline">{task.title}</Link> : <span className="font-medium">{task.title}</span>}
        <span dir="ltr" className="block text-xs text-muted">{task.number}</span>
      </th>
      <td className="p-3 text-muted">{linkText(task.link) || '—'}</td>
      {days.map((d) => <td key={d} className="p-2 text-center">{d < task.addedOn && !task.days[d] ? <span className="text-muted">—</span> : <WeekCell task={task} day={d} open={mayLog && d <= today && d >= task.firstDay} />}</td>)}
      <td dir="ltr" className="p-3 text-center font-bold tabular-nums">{clockText(sumOf([task], days))}</td>
    </tr>
  );
}

function WeekTable({ rows, days, today }: { rows: TaskCalendarRowDto[]; days: string[]; today: string }) {
  const { t } = useTranslation('tasks');
  const weekdays = useWeekdays();
  return (
    <div className="overflow-x-auto p-3 sm:p-5">
      <table className="w-full text-sm">
        <caption className="sr-only">{t('hours.tabs.week')}</caption>
        <thead className="bg-neutral-50 text-muted">
          <tr className="border-b border-neutral-200">
            <th scope="col" className="px-4 py-3 text-start font-medium">{t('columns.title')}</th>
            <th scope="col" className="px-4 py-3 text-start font-medium">{t('columns.link')}</th>
            {days.map((d) => <th key={d} scope="col" className="px-2 py-3 font-medium">{weekdays[weekdayOf(d)]}<span dir="ltr" className="block text-xs font-normal">{d.slice(5)}</span></th>)}
            <th scope="col" className="px-4 py-3 font-medium">{t('hours.total')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => <Row key={r.id} task={r} days={days} today={today} />)}
          <tr className="bg-neutral-50 font-bold">
            <th scope="row" colSpan={2} className="p-3 text-start">{t('hours.daySum')}</th>
            {days.map((d) => <td key={d} dir="ltr" className="p-3 text-center tabular-nums">{clockText(sumOf(rows, [d]))}</td>)}
            <td dir="ltr" className="p-3 text-center tabular-nums">{clockText(sumOf(rows, days))}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function WeekExport({ rows, days }: { rows: TaskCalendarRowDto[]; days: string[] }) {
  const { t } = useTranslation('tasks');
  const columns = [
    { id: 'number', header: t('columns.number'), value: (x: TaskCalendarRowDto) => x.number },
    { id: 'title', header: t('columns.title'), value: (x: TaskCalendarRowDto) => x.title },
    { id: 'link', header: t('columns.link'), value: (x: TaskCalendarRowDto) => linkText(x.link) },
    ...days.map((d) => ({ id: d, header: d, value: (x: TaskCalendarRowDto) => toHours(x.days[d] ?? 0) })),
    { id: 'total', header: t('hours.total'), value: (x: TaskCalendarRowDto) => toHours(sumOf([x], days)) },
  ];
  return <ExchangeButtons permissions={{ export: CorePermission.TasksHoursExport }} exporting={{ columns, filename: 'working-week', pageRows: rows, total: rows.length, loadAll: () => Promise.resolve(rows) }} />;
}

/** My week: a box per task and day (FR-301). */
export function WeekView() {
  const { t } = useTranslation('tasks');
  const today = riyadhToday();
  const [start, setStart] = useState(() => weekStart(today));
  const [search, setSearch] = useState('');
  const [linkedTo, setLinkedTo] = useState('');
  const query = useTaskCalendar(start, addDays(start, 6));
  const rows = (query.data?.tasks ?? []).filter((x) => matchesText([x.title, x.number, linkText(x.link)], search) && (!linkedTo || (x.link?.kind ?? 'none') === linkedTo));
  const days = shownDays(start, rows);
  return (
    <ListCard>
      <PeriodBar
        label={t('hours.weekRange', { from: ltr(start), to: ltr(addDays(start, 6)) })}
        previous={{ label: t('hours.previousWeek'), go: () => setStart(addDays(start, -7)) }}
        next={{ label: t('hours.nextWeek'), go: () => setStart(addDays(start, 7)), disabled: addDays(start, 7) > today }}
        picker={{ label: t('hours.pickWeek'), value: start, max: today, go: (day) => setStart(weekStart(day)) }}
        start={<SearchInput aria-label={t('hours.search')} placeholder={t('hours.search')} value={search} onChange={(e) => setSearch(e.target.value)} />}
      >
        <Select aria-label={t('filters.linkedTo')} className="h-12 w-44" value={linkedTo} onChange={(e) => setLinkedTo(e.target.value)}>
          <option value="">{t('hours.allSources')}</option>
          {TASK_LINK_KINDS.map((k) => <option key={k} value={k}>{t(`linkedTo.${k}`)}</option>)}
        </Select>
        <WeekExport rows={rows} days={days} />
      </PeriodBar>
      <p className="px-5 pt-3 text-sm text-muted">{t('hours.weekHint')}</p>
      {query.isError && <Alert>{t('hours.loadFailed')}</Alert>}
      {query.data && rows.length === 0 ? <p className="px-4 py-10 text-center text-muted">{t('hours.empty')}</p> : <WeekTable rows={rows} days={days} today={today} />}
    </ListCard>
  );
}
