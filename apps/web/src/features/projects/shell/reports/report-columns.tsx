import type { ReportRowDto } from '@arweqah-platform/shared';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { Badge, RowAction, type Column } from '@/shared/ui';
import { formatDate } from '@/shared/lib/format-date';
import { PROJECT_KEYS } from '../project-keys';
import { STATUS_TONE } from './reports-model';

interface Handlers { can: (key: string) => boolean; onEdit: (row: ReportRowDto) => void; onDelete: (row: ReportRowDto) => void }

export function StatusBadge({ status }: { status: ReportRowDto['declaredStatus'] }) {
  const { t } = useTranslation('projects');
  return <Badge tone={STATUS_TONE[status]}>{t(`reports.status.${status}`)}</Badge>;
}

/** The columns of the list (the actions column last, every action an icon) and of its export file. */
export function useReportColumns({ can, onEdit, onDelete }: Handlers): { columns: Column<ReportRowDto>[]; exportColumns: ExportColumn<ReportRowDto>[] } {
  const { t } = useTranslation('projects');
  const period = (r: ReportRowDto) => `${formatDate(r.periodFrom)} ← ${formatDate(r.periodTo)}`;
  return {
    columns: [
      { id: 'number', header: t('reports.number'), cell: (r) => <b>{t('reports.title', { n: r.number })}{r.correctsNumber ? <span className="ms-2 text-xs text-muted">{t('reports.correctsOf', { n: r.correctsNumber })}</span> : null}</b> },
      { id: 'period', header: t('reports.period'), cell: (r) => <span dir="ltr">{period(r)}</span> },
      { id: 'status', header: t('reports.declared'), cell: (r) => <StatusBadge status={r.declaredStatus} /> },
      { id: 'state', header: t('reports.stateColumn'), cell: (r) => <span className="flex gap-1"><Badge tone={r.state === 'issued' ? 'success' : 'neutral'}>{t(`reports.state.${r.state}`)}</Badge>{r.sharedWithOwner && <Badge tone="info">{t('reports.sharedBadge')}</Badge>}</span> },
      {
        id: 'actions',
        header: t('reports.actions'),
        cell: (r) => (
          <span className="flex gap-1" onClick={(e) => e.stopPropagation()}>
            {r.state === 'draft' && can(PROJECT_KEYS.reportEdit) && <RowAction label={t('reports.edit')} icon={Pencil} onClick={() => onEdit(r)} />}
            {r.state === 'draft' && can(PROJECT_KEYS.reportDelete) && <RowAction danger label={t('reports.delete')} icon={Trash2} onClick={() => onDelete(r)} />}
          </span>
        ),
      },
    ],
    exportColumns: [
      { id: 'number', header: t('reports.number'), value: (r) => String(r.number) },
      { id: 'period', header: t('reports.period'), value: period },
      { id: 'status', header: t('reports.declared'), value: (r) => t(`reports.status.${r.declaredStatus}`) },
      { id: 'state', header: t('reports.stateColumn'), value: (r) => t(`reports.state.${r.state}`) },
      { id: 'shared', header: t('reports.sharedBadge'), value: (r) => (r.sharedWithOwner ? t('reports.yes') : t('reports.no')) },
      { id: 'summary', header: t('reports.summary'), value: (r) => r.summary },
    ],
  };
}
