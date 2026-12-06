import { changeRequestCode, type ChangeRequestDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, type Column } from '@/shared/ui';
import { signed, STATUS_TONE } from './payments-model';

/** The columns of the change-requests table and of its export file. */
export function useChangeColumns(): { columns: Column<ChangeRequestDto>[]; exportColumns: ExportColumn<ChangeRequestDto>[] } {
  const { t } = useTranslation('projects');
  const codes = (c: ChangeRequestDto) => c.deliverables.map((d) => d.code).join(', ');
  return {
    columns: [
      { id: 'seq', header: t('payments.change.number'), cell: (c) => <b dir="ltr">{changeRequestCode(c.seq)}</b> },
      { id: 'title', header: t('payments.change.title'), cell: (c) => c.title },
      { id: 'date', header: t('payments.change.date'), cell: (c) => <span dir="ltr">{formatDate(c.requestedOn)}</span> },
      { id: 'deliverables', header: t('payments.change.affected'), cell: (c) => <span dir="ltr">{codes(c) || '—'}</span> },
      { id: 'value', header: t('payments.change.value'), cell: (c) => <span dir="ltr">{signed(c.valueImpact, formatNumber)}</span> },
      { id: 'duration', header: t('payments.change.duration'), cell: (c) => <span dir="ltr">{signed(c.durationImpact, formatNumber)}</span> },
      { id: 'email', header: t('payments.email.column'), cell: (c) => (c.email ? <Badge tone={c.email.status === 'sent' ? 'success' : 'danger'}>{t(`payments.email.statusOf.${c.email.status}`)}</Badge> : '—') },
      { id: 'status', header: t('payments.change.status'), cell: (c) => <Badge tone={STATUS_TONE[c.status]}>{t(`payments.change.statusOf.${c.status}`)}</Badge> },
    ],
    exportColumns: [
      { id: 'seq', header: t('payments.change.number'), value: (c) => changeRequestCode(c.seq) },
      { id: 'title', header: t('payments.change.title'), value: (c) => c.title },
      { id: 'date', header: t('payments.change.date'), value: (c) => formatDate(c.requestedOn) },
      { id: 'deliverables', header: t('payments.change.affected'), value: codes },
      { id: 'value', header: t('payments.change.value'), value: (c) => (c.valueImpact === null ? '' : c.valueImpact) },
      { id: 'duration', header: t('payments.change.duration'), value: (c) => c.durationImpact },
      { id: 'email', header: t('payments.email.column'), value: (c) => (c.email ? t(`payments.email.statusOf.${c.email.status}`) : '') },
      { id: 'status', header: t('payments.change.status'), value: (c) => t(`payments.change.statusOf.${c.status}`) },
    ],
  };
}
