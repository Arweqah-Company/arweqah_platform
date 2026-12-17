import type { OverviewDeliverableDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { DataTable, ProgressBar } from '@/shared/ui';
import { OverviewCard } from './overview-card';

/** «Main deliverables»: the plan's first-level rows with progress, start and end, and the button to the plan. */
export function OverviewDeliverablesCard({ projectId, rows }: { projectId: string; rows: OverviewDeliverableDto[] }) {
  const { t } = useTranslation('projects');
  return (
    <OverviewCard title={t('overview.deliverables.title')} to={`/projects/${projectId}/plan`} linkLabel={t('overview.deliverables.plan')} tour="overview-deliverables">
      <DataTable<OverviewDeliverableDto>
        caption={t('overview.deliverables.title')}
        rows={rows}
        empty={t('overview.deliverables.empty')}
        rowKey={(r) => r.id}
        columns={[
          { id: 'name', header: t('overview.deliverables.name'), cell: (r) => <span><span dir="ltr" className="text-muted">{r.wbs}</span> <b>{r.name}</b></span> },
          { id: 'progress', header: t('overview.deliverables.progress'), cell: (r) => <span className="flex items-center gap-2"><span className="w-10 text-xs text-muted" dir="ltr">{formatNumber(r.progress)}%</span><ProgressBar value={r.progress} label={t('overview.deliverables.progress')} /></span> },
          { id: 'start', header: t('overview.deliverables.start'), cell: (r) => (r.start ? formatDate(r.start) : '—') },
          { id: 'end', header: t('overview.deliverables.end'), cell: (r) => (r.end ? formatDate(r.end) : '—') },
        ]}
      />
    </OverviewCard>
  );
}
