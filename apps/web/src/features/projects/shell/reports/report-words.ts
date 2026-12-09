import type { TFunction } from 'i18next';
import type { ReportExtrasWords } from '@/shared/ui';

/** The sentences of a report's data blocks, in the team's texts. */
export const reportWords = (t: TFunction): ReportExtrasWords => ({
  noAsks: t('reports.noAsks'),
  noRows: t('reports.noRows'),
  latePayment: t('reports.latePayment'),
  dueOn: (date) => t('reports.dueOn', { date }),
  paymentsLine: (value, collected) => t('reports.paymentsLine', { value, collected }),
  costsLine: (budget, spent, remaining) => t('reports.costsLine', { budget, spent, remaining }),
  days: (n) => t('reports.days', { n }),
  changeStatus: (status) => t(`payments.change.statusOf.${status}`, status),
});
