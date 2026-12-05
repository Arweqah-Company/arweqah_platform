import type { ProjectContractPageDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { StatTile } from '@/shared/ui';
import { signed } from './payments-model';

const money = (n: number | null) => (n === null ? '—' : formatNumber(n));

/** The four figures of the contract tab: the value before tax, the approved changes, the current value (contract + approved changes) and the end of the contract. */
export function ContractCards({ page }: { page: ProjectContractPageDto }) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-tour="project-payments-cards">
      <StatTile label={t('payments.card.value')} value={money(page.contract?.value ?? null)} hint={t('costs.sar')} />
      <StatTile label={t('payments.card.approved')} value={signed(page.approvedImpact, formatNumber)} hint={t('costs.sar')} />
      <StatTile label={t('payments.card.current')} value={money(page.currentValue)} hint={t('payments.card.currentHint')} />
      <StatTile label={t('payments.card.end')} value={page.endDate ? formatDate(page.endDate) : '—'} />
    </div>
  );
}
