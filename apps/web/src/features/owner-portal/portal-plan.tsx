import type { PortalPlanRowDto } from '@arweqah-platform/shared';
import { ListTree } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { Badge, DataTable, EmptyState, ProgressBar, type Column } from '@/shared/ui';
import { usePortalPlan } from './api';

const INDENT = ['', 'ps-3', 'ps-6', 'ps-9'];
const TONE = { not_started: 'neutral', in_progress: 'info', done: 'success', late: 'danger' } as const;

/** The plan as the manager shared it: numbering, name, dates, progress and status of every row. */
export function PortalPlan({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const plan = usePortalPlan(token);
  const columns: Column<PortalPlanRowDto>[] = [
    { header: t('plan.wbs'), cell: (r) => <bdi dir="ltr">{r.wbs}</bdi> },
    { header: t('plan.name'), cell: (r) => <span className={`${r.leaf ? '' : 'font-bold'} ${INDENT[Math.min(3, Math.max(0, r.level - 1))]}`}>{r.name}</span> },
    { header: t('plan.start'), cell: (r) => (r.start ? formatDate(r.start) : '—') },
    { header: t('plan.end'), cell: (r) => (r.end ? formatDate(r.end) : '—') },
    { header: t('plan.progress'), cell: (r) => <span className="inline-flex items-center gap-2"><ProgressBar value={r.progress} label={`${r.name} ${r.progress}%`} /><bdi dir="ltr">{r.progress}%</bdi></span> },
    { header: t('plan.status'), cell: (r) => (r.status ? <Badge tone={TONE[r.status]}>{t(`plan.statuses.${r.status}`)}</Badge> : '—') },
  ];
  return <DataTable caption={t('plan.title')} columns={columns} rows={plan.data?.rows} rowKey={(r) => r.id} isLoading={plan.isPending} error={plan.error} empty={<EmptyState icon={ListTree} title={t('plan.empty')} />} />;
}
