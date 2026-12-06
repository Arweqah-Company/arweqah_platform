import type { PortalChangeDto, PortalPaymentsDto } from '@arweqah-platform/shared';
import { WalletCards } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Alert, Badge, DataTable, EmptyState, StatTile, type Column } from '@/shared/ui';
import { usePortalPayments } from './api';
import { useChangeActions } from './portal-change-actions';

const PAY_TONE = { paid: 'success', late: 'danger', pending: 'info' } as const;
const CHANGE_TONE = { sent: 'warning', approved: 'success', rejected: 'danger' } as const;
type Payment = PortalPaymentsDto['payments'][number];

function PaymentsTable({ page }: { page: PortalPaymentsDto }) {
  const { t } = useTranslation('owner-portal');
  const columns: Column<Payment>[] = [
    { header: t('payments.name'), cell: (p) => p.name },
    { header: t('payments.percent'), cell: (p) => <bdi dir="ltr">{p.percent}%</bdi> },
    { header: t('payments.amount'), cell: (p) => (p.amount === null ? '—' : <bdi dir="ltr">{formatNumber(p.amount)}</bdi>) },
    { header: t('payments.dueOn'), cell: (p) => (p.dueOn ? formatDate(p.dueOn) : '—') },
    { header: t('payments.status'), cell: (p) => <Badge tone={PAY_TONE[p.status]}>{t(`payments.statuses.${p.status}`)}</Badge> },
  ];
  return <DataTable caption={t('payments.title')} columns={columns} rows={page.payments} rowKey={(p) => p.id} empty={<EmptyState icon={WalletCards} title={t('payments.empty')} />} />;
}

function ChangesTable({ token, changes }: { token: string; changes: PortalChangeDto[] }) {
  const { t } = useTranslation('owner-portal');
  const { actions, dialogs } = useChangeActions(token);
  const columns: Column<PortalChangeDto>[] = [
    { header: t('payments.changeNo'), cell: (c) => <bdi dir="ltr">{c.seq}</bdi> },
    { header: t('payments.changeTitle'), cell: (c) => c.title },
    { header: t('payments.requestedOn'), cell: (c) => formatDate(c.requestedOn) },
    { header: t('payments.valueImpact'), cell: (c) => (c.valueImpact === null ? '—' : <bdi dir="ltr">{formatNumber(c.valueImpact)}</bdi>) },
    { header: t('payments.durationImpact'), cell: (c) => <bdi dir="ltr">{c.durationImpact}</bdi> },
    { header: t('payments.status'), cell: (c) => <Badge tone={CHANGE_TONE[c.status]}>{t(`payments.changeStatuses.${c.status}`)}</Badge> },
  ];
  return (
    <>
      <DataTable caption={t('payments.changes')} columns={columns} rows={changes} rowKey={(c) => c.id} actions={actions} empty={<p className="p-4 text-sm text-muted">{t('payments.noChanges')}</p>} />
      {dialogs}
    </>
  );
}

/** The contract value, the payment schedule and the change requests the team sent. */
export function PortalPayments({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const query = usePortalPayments(token);
  if (query.error) return <Alert tone="danger">{t('unavailable')}</Alert>;
  const page = query.data;
  if (!page) return <div role="status" aria-label={t('loading')} className="h-32 animate-pulse rounded-3xl bg-white" />;
  return (
    <div className="grid gap-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile label={t('payments.contractValue')} value={page.contractValue === null ? undefined : formatNumber(page.contractValue)} />
        <StatTile label={t('payments.currentValue')} value={page.currentValue === null ? undefined : formatNumber(page.currentValue)} />
      </div>
      <PaymentsTable page={page} />
      <ChangesTable token={token} changes={page.changes} />
    </div>
  );
}
