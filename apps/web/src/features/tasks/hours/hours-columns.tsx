import type { TaskHoursRowDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatNumber } from '@/shared/lib/format-number';
import type { Column } from '@/shared/ui';
import { linkPath, linkText } from '../link-text';
import { TaskStatusBadge } from '../task-badges';

export const toHours = (minutes: number): number => Math.round((minutes / 60) * 100) / 100;

export function useHoursColumns(): Column<TaskHoursRowDto>[] {
  const { t } = useTranslation('tasks');
  const amount = (minutes: number) => <span className="tabular-nums">{formatNumber(toHours(minutes))}</span>;
  return [
    {
      id: 'title',
      header: t('columns.title'),
      className: 'min-w-56',
      cell: (x) => (
        <span className="flex flex-col gap-1">
          {x.canOpen ? <Link to={`/tasks/${x.id}`} className="font-medium hover:underline">{x.title}</Link> : <span className="font-medium">{x.title}</span>}
          <span dir="ltr" className="self-start text-xs text-muted">{x.number}</span>
        </span>
      ),
    },
    { id: 'assignee', header: t('columns.assignee'), cell: (x) => x.assignee.name },
    { id: 'link', header: t('columns.link'), cell: (x) => (x.link ? <Link to={linkPath(x.link)} className="text-link hover:underline">{linkText(x.link)}</Link> : '—') },
    { id: 'status', header: t('columns.status'), cell: (x) => <TaskStatusBadge status={x.status} /> },
    { id: 'estimate', header: t('hours.estimate'), cell: (x) => (x.estimateMinutes === null ? '—' : amount(x.estimateMinutes)) },
    { id: 'period', header: t('hours.period'), cell: (x) => <strong>{amount(x.periodMinutes)}</strong> },
    { id: 'total', header: t('hours.total'), cell: (x) => amount(x.totalMinutes) },
  ];
}

export function useHoursExportColumns(): ExportColumn<TaskHoursRowDto>[] {
  const { t } = useTranslation('tasks');
  return [
    { id: 'number', header: t('columns.number'), value: (x) => x.number },
    { id: 'title', header: t('columns.title'), value: (x) => x.title },
    { id: 'assignee', header: t('columns.assignee'), value: (x) => x.assignee.name },
    { id: 'link', header: t('columns.link'), value: (x) => linkText(x.link) },
    { id: 'status', header: t('columns.status'), value: (x) => t(`status.${x.status}`) },
    { id: 'estimate', header: t('hours.estimate'), value: (x) => (x.estimateMinutes === null ? '' : toHours(x.estimateMinutes)) },
    { id: 'period', header: t('hours.period'), value: (x) => toHours(x.periodMinutes) },
    { id: 'total', header: t('hours.total'), value: (x) => toHours(x.totalMinutes) },
  ];
}
