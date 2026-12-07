import { VALUE_KINDS, type ValueChangeDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatDateTime } from '@/shared/lib/format-date';
import { matchesText } from '@/shared/lib/text-match';
import { type Column, type FilterField } from '@/shared/ui';

/** A recorded value as shown: a date or a number kept in one piece. */
export const Figure = ({ value }: { value: string }) => <span dir="ltr">{value}</span>;

export function useCorrectionName(): (c: ValueChangeDto) => string {
  const { t, i18n } = useTranslation('projects');
  return (c) => (c.changedBy ? (i18n.language === 'ar' ? c.changedBy.nameAr : c.changedBy.nameEn || c.changedBy.nameAr) : t('corrections.unknown'));
}

/** The filters: the project and the kind of value. */
export function useCorrectionFields(rows: ValueChangeDto[] | undefined): FilterField[] {
  const { t } = useTranslation('projects');
  const projects = new Map((rows ?? []).map((r) => [r.projectId, r.projectName] as const));
  return [
    { id: 'projectId', label: t('corrections.project'), type: 'select', options: [...projects].map(([value, label]) => ({ value, label })) },
    { id: 'kind', label: t('corrections.kind'), type: 'select', options: VALUE_KINDS.map((k) => ({ value: k, label: t(`valueKind.${k}`) })) },
  ];
}

/** The search looks in the project, the record, the note and the person; the filters narrow by project and kind. */
export function narrowCorrections(rows: ValueChangeDto[] | undefined, term: string, filters: { projectId?: string; kind?: string }, by: (c: ValueChangeDto) => string): ValueChangeDto[] | undefined {
  return rows?.filter((r) => matchesText([r.projectName, r.recordName ?? '', r.note ?? '', r.itemTitle ?? '', by(r)], term) && (!filters.projectId || r.projectId === filters.projectId) && (!filters.kind || r.kind === filters.kind));
}

export function useCorrectionColumns(): { columns: Column<ValueChangeDto>[]; exportColumns: ExportColumn<ValueChangeDto>[] } {
  const { t } = useTranslation('projects');
  const by = useCorrectionName();
  const reason = (c: ValueChangeDto) => (c.reason === 'entry_correction' ? c.note ?? '' : t('corrections.changeItem', { seq: c.changeSeq ?? '', title: c.itemTitle ?? '' }));
  return {
    columns: [
      { id: 'project', header: t('corrections.project'), cell: (r) => <span className="font-medium">{r.projectName}</span> },
      { id: 'kind', header: t('corrections.kind'), cell: (r) => t(`valueKind.${r.kind}`) },
      { id: 'record', header: t('corrections.record'), cell: (r) => r.recordName ?? '—' },
      { id: 'before', header: t('corrections.before'), cell: (r) => <Figure value={r.before} /> },
      { id: 'after', header: t('corrections.after'), cell: (r) => <Figure value={r.after} /> },
      { id: 'reason', header: t('corrections.reason'), cell: (r) => <span className="line-clamp-2 max-w-xs">{reason(r)}</span> },
      { id: 'by', header: t('corrections.by'), cell: (r) => by(r) },
      { id: 'at', header: t('corrections.at'), cell: (r) => <span dir="ltr">{formatDateTime(r.changedAt)}</span> },
    ],
    exportColumns: [
      { id: 'project', header: t('corrections.project'), value: (r) => r.projectName },
      { id: 'kind', header: t('corrections.kind'), value: (r) => t(`valueKind.${r.kind}`) },
      { id: 'record', header: t('corrections.record'), value: (r) => r.recordName ?? '' },
      { id: 'before', header: t('corrections.before'), value: (r) => r.before },
      { id: 'after', header: t('corrections.after'), value: (r) => r.after },
      { id: 'reason', header: t('corrections.reason'), value: reason },
      { id: 'by', header: t('corrections.by'), value: by },
      { id: 'at', header: t('corrections.at'), value: (r) => formatDateTime(r.changedAt) },
    ],
  };
}
