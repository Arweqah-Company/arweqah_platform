import { projectRequestCode, type ProjectRequestDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatDateTime } from '@/shared/lib/format-date';
import { Badge, type Column } from '@/shared/ui';
import { DirectionBadge, PriorityBadge, StateBadge, TypeBadge } from './request-badges';

/** The columns of the list and of its export file. */
export function useRequestColumns(): { columns: Column<ProjectRequestDto>[]; exportColumns: ExportColumn<ProjectRequestDto>[] } {
  const { t, i18n } = useTranslation('projects');
  const person = (p: ProjectRequestDto['assignee']) => (p ? (i18n.language === 'ar' ? p.nameAr : p.nameEn) || p.nameAr : '');
  const state = (r: ProjectRequestDto) => (r.cancelled ? t('requests.cancelled') : r.holder ? `${t(`requests.holder.${r.holder}`)}` : t('requests.step.done'));
  return {
    columns: [
      { id: 'seq', header: t('requests.col.number'), cell: (r) => <b dir="ltr">{projectRequestCode(r.seq)}</b> },
      { id: 'title', header: t('requests.col.title'), cell: (r) => <span className="flex flex-wrap items-center gap-2"><span>{r.title}</span>{r.rejectedByOwner && <Badge tone="warning">{t('requests.rejected')}</Badge>}</span> },
      { id: 'direction', header: t('requests.col.direction'), cell: (r) => <DirectionBadge origin={r.origin} /> },
      { id: 'type', header: t('requests.col.type'), cell: (r) => <TypeBadge type={r.type} /> },
      { id: 'priority', header: t('requests.col.priority'), cell: (r) => <PriorityBadge priority={r.priority} /> },
      { id: 'due', header: t('requests.col.due'), cell: (r) => <span dir="ltr" className="text-sm">{formatDateTime(r.dueAt)}</span> },
      { id: 'state', header: t('requests.col.state'), cell: (r) => <StateBadge request={r} /> },
    ],
    exportColumns: [
      { id: 'seq', header: t('requests.col.number'), value: (r) => projectRequestCode(r.seq) },
      { id: 'title', header: t('requests.col.title'), value: (r) => r.title },
      { id: 'direction', header: t('requests.col.direction'), value: (r) => t(`requests.direction.${r.origin}`) },
      { id: 'type', header: t('requests.col.type'), value: (r) => t(`requests.type.${r.type}`) },
      { id: 'priority', header: t('requests.col.priority'), value: (r) => t(`requests.priority.${r.priority}`) },
      { id: 'due', header: t('requests.col.due'), value: (r) => formatDateTime(r.dueAt, true) },
      { id: 'state', header: t('requests.col.state'), value: state },
      { id: 'assignee', header: t('requests.assignee'), value: (r) => person(r.assignee) },
      { id: 'createdBy', header: t('requests.createdBy'), value: (r) => person(r.createdBy) },
    ],
  };
}
