import type { OverviewFinanceDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge } from '@/shared/ui';
import { OverviewCard } from './overview-card';

const money = (v: number | null): string => (v === null ? '—' : formatNumber(v));

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-neutral-50 p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-bold" dir="ltr">{value}</p>
    </div>
  );
}

/** «Value and money»: the contract badge, four tiles (contract before VAT, approved changes, current value, budget / spent) and the contract line. Amounts show only to a role that holds the amounts key. */
export function OverviewFinanceCard({ projectId, finance }: { projectId: string; finance: OverviewFinanceDto }) {
  const { t } = useTranslation('projects');
  return (
    <OverviewCard title={t('overview.finance.title')} to={`/projects/${projectId}/payments`} linkLabel={t('overview.finance.details')} action={<Badge tone={finance.contractNo ? 'success' : 'warning'}>{finance.contractNo ? t('overview.finance.contract', { no: finance.contractNo }) : t('overview.finance.noContract')}</Badge>} tour="overview-finance">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
        <Tile label={t('overview.finance.value')} value={money(finance.contractValue)} />
        <Tile label={t('overview.finance.changes')} value={money(finance.approvedChanges)} />
        <Tile label={t('overview.finance.current')} value={money(finance.currentValue)} />
        <Tile label={t('overview.finance.budgetSpent')} value={`${money(finance.budget)} / ${money(finance.spent)}`} />
      </div>
      {finance.contractNo && (
        <p className="text-sm text-muted">
          {[finance.party, finance.ourRole ? t(`ourRoleOf.${finance.ourRole}`) : null, finance.signedOn ? formatDate(finance.signedOn) : null, finance.vatPercent !== null ? `${t('overview.finance.vat')} ${formatNumber(finance.vatPercent)}%` : null, finance.paymentsCount !== null ? t('overview.finance.payments', { n: formatNumber(finance.paymentsCount) }) : null].filter(Boolean).join(' · ')}
        </p>
      )}
    </OverviewCard>
  );
}
