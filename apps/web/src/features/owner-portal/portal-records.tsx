import type { PortalRisksDto, PortalTargetsDto } from '@arweqah-platform/shared';
import { Gauge, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, DataTable, EmptyState, type Column } from '@/shared/ui';
import { usePortalRisks, usePortalTargets } from './api';

const GRADE_TONE = { high: 'danger', medium: 'warning', low: 'neutral' } as const;
type Risk = PortalRisksDto['rows'][number];
type Target = PortalTargetsDto['rows'][number];

/** «Shared risks»: the open risks the team chose to show (what, how serious, which category). */
export function PortalRisks({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const risks = usePortalRisks(token);
  const columns: Column<Risk>[] = [
    { header: t('risks.name'), cell: (r) => <b>{r.title}</b> },
    { header: t('risks.severity'), cell: (r) => <span className="flex items-center gap-2"><Badge tone={GRADE_TONE[r.grade]}>{t(`risks.grades.${r.grade}`)}</Badge><bdi dir="ltr" className="text-xs text-muted">{r.severity}</bdi></span> },
    { header: t('risks.category'), cell: (r) => t(`risks.categories.${r.category}`, { defaultValue: r.category }) },
  ];
  return <DataTable caption={t('risks.title')} columns={columns} rows={risks.data?.rows} rowKey={(r) => r.id} isLoading={risks.isPending} error={risks.error} empty={<EmptyState icon={ShieldAlert} title={t('risks.empty')} />} />;
}

/** «Targets»: each target with what was reached of what was agreed. */
export function PortalTargets({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const targets = usePortalTargets(token);
  const columns: Column<Target>[] = [
    { header: t('targets.name'), cell: (r) => <b>{r.name}</b> },
    { header: t('targets.kind'), cell: (r) => t(`targets.kinds.${r.kind}`) },
    { header: t('targets.indicator'), cell: (r) => r.indicator },
    { header: t('targets.achieved'), cell: (r) => <bdi dir="ltr">{formatNumber(r.achieved)} / {formatNumber(r.targetValue)} {r.unit}</bdi> },
    { header: t('targets.percent'), cell: (r) => <bdi dir="ltr">{r.percent}%</bdi> },
  ];
  return <DataTable caption={t('targets.title')} columns={columns} rows={targets.data?.rows} rowKey={(r) => r.id} isLoading={targets.isPending} error={targets.error} empty={<EmptyState icon={Gauge} title={t('targets.empty')} />} />;
}
