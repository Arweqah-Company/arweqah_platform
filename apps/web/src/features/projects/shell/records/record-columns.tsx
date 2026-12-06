import type { RecordRowDto } from '@arweqah-platform/shared';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { RowAction, type Column } from '@/shared/ui';
import { personName } from '../targets/targets-model';
import { StateBadge, TypeBadge } from './record-badges';
import { recordKey } from './records-model';

interface Handlers { can: (key: string) => boolean; onEdit: (row: RecordRowDto) => void; onDelete: (row: RecordRowDto) => void }

/** The columns of the list (the actions column last, every action an icon) and of its export file. */
export function useRecordColumns({ can, onEdit, onDelete }: Handlers): { columns: Column<RecordRowDto>[]; exportColumns: ExportColumn<RecordRowDto>[] } {
  const { t, i18n } = useTranslation('projects');
  const owner = (r: RecordRowDto) => personName(r.owner, i18n.language);
  const state = (r: RecordRowDto) => (r.status ? t(`records.status.${r.status}`) : '');
  return {
    columns: [
      { id: 'title', header: t('records.title'), cell: (r) => <b>{r.title}</b> },
      { id: 'type', header: t('records.typeColumn'), cell: (r) => <TypeBadge type={r.type} /> },
      { id: 'state', header: t('records.state'), cell: (r) => <StateBadge row={r} /> },
      { id: 'owner', header: t('records.owner'), cell: (r) => owner(r) || '—' },
      { id: 'recordedOn', header: t('records.recordedOn'), cell: (r) => <span dir="ltr">{r.recordedOn}</span> },
      {
        id: 'actions',
        header: t('records.actions'),
        cell: (r) => (
          <span className="flex gap-1" onClick={(e) => e.stopPropagation()}>
            {can(recordKey(r.type, 'edit')) && <RowAction label={t('records.edit')} icon={Pencil} onClick={() => onEdit(r)} />}
            {can(recordKey(r.type, 'delete')) && <RowAction danger label={t('records.delete')} icon={Trash2} onClick={() => onDelete(r)} />}
          </span>
        ),
      },
    ],
    exportColumns: [
      { id: 'title', header: t('records.title'), value: (r) => r.title },
      { id: 'type', header: t('records.typeColumn'), value: (r) => t(`records.type.${r.type}`) },
      { id: 'status', header: t('records.state'), value: state },
      { id: 'severity', header: t('records.severity'), value: (r) => (r.severity === null ? '' : String(r.severity)) },
      { id: 'owner', header: t('records.owner'), value: owner },
      { id: 'recordedOn', header: t('records.recordedOn'), value: (r) => r.recordedOn },
    ],
  };
}
