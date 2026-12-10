import type { OverviewLastReportDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { Badge } from '@/shared/ui';
import { CardEmpty, OverviewCard } from './overview-card';

const TONE = { on_track: 'success', at_risk: 'warning', off_track: 'danger' } as const;

/** «Latest status report»: «Report N · declared status», its period and the link to all reports. */
export function OverviewReportCard({ projectId, report }: { projectId: string; report: OverviewLastReportDto | null }) {
  const { t } = useTranslation('projects');
  return (
    <OverviewCard title={t('overview.report.title')} to={`/projects/${projectId}/reports`} linkLabel={t('overview.report.all')} tour="overview-report">
      {report ? (
        <div className="flex flex-wrap items-center gap-3">
          <b>{t('overview.report.line', { n: report.number })}</b>
          <Badge tone={TONE[report.declaredStatus]}>{t(`reports.status.${report.declaredStatus}`)}</Badge>
          <span className="text-sm text-muted" dir="ltr">{formatDate(report.periodFrom)} ← {formatDate(report.periodTo)}</span>
        </div>
      ) : <CardEmpty>{t('overview.report.none')}</CardEmpty>}
    </OverviewCard>
  );
}
