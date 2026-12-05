import type { PaymentDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, type Column } from '@/shared/ui';
import { BillingStageCell, NextStepCell } from './path/billing-cells';
import { useBillingText } from './path/billing-text';

const money = (n: number | null) => (n === null ? '—' : formatNumber(n));

/** The columns of the payments table and of its export file. */
export function usePaymentColumns(onOpen: (payment: PaymentDto) => void): { columns: Column<PaymentDto>[]; exportColumns: ExportColumn<PaymentDto>[] } {
  const { t } = useTranslation('projects');
  const codes = (p: PaymentDto) => p.deliverables.map((d) => d.code).join(', ');
  const text = useBillingText();
  const stageName = (p: PaymentDto) => (p.billing.current === 'done' ? t('payments.path.stageDone') : text.stage(p.billing.current).name);
  const nextName = (p: PaymentDto) => (p.billing.next ? text.step(p.billing.next.id).name : '');
  const status = (p: PaymentDto) => t(p.late ? 'payments.pay.late' : 'payments.pay.onTime');
  return {
    columns: [
      { id: 'name', header: t('payments.pay.name'), cell: (p) => <b>{p.name}</b> },
      { id: 'percent', header: t('payments.pay.percent'), cell: (p) => <span dir="ltr">{formatNumber(p.percent)}%</span> },
      { id: 'amount', header: t('payments.pay.amount'), cell: (p) => <span dir="ltr">{money(p.amount)}</span> },
      { id: 'deliverables', header: t('payments.pay.deliverables'), cell: (p) => <span dir="ltr">{codes(p) || '—'}</span> },
      { id: 'due', header: t('payments.pay.due'), cell: (p) => <span dir="ltr">{p.dueOn ? formatDate(p.dueOn) : '—'}</span> },
      { id: 'stage', header: t('payments.path.stageCol'), cell: (p) => <BillingStageCell billing={p.billing} /> },
      { id: 'next', header: t('payments.path.nextCol'), cell: (p) => <NextStepCell billing={p.billing} onOpen={() => onOpen(p)} /> },
      { id: 'status', header: t('payments.pay.status'), cell: (p) => <Badge tone={p.late ? 'danger' : 'success'}>{status(p)}</Badge> },
    ],
    exportColumns: [
      { id: 'name', header: t('payments.pay.name'), value: (p) => p.name },
      { id: 'percent', header: t('payments.pay.percent'), value: (p) => p.percent },
      { id: 'amount', header: t('payments.pay.amount'), value: (p) => (p.amount === null ? '' : p.amount) },
      { id: 'deliverables', header: t('payments.pay.deliverables'), value: codes },
      { id: 'due', header: t('payments.pay.due'), value: (p) => (p.dueOn ? formatDate(p.dueOn) : '') },
      { id: 'stage', header: t('payments.path.stageCol'), value: stageName },
      { id: 'next', header: t('payments.path.nextCol'), value: nextName },
      { id: 'status', header: t('payments.pay.status'), value: status },
    ],
  };
}
