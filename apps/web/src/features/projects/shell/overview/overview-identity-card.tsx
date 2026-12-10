import type { ProjectDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, ProgressBar } from '@/shared/ui';
import { useStageLabel } from '../../project-list';
import { Fact, named } from '../project-fact';
import { OverviewCard } from './overview-card';

const TONE = { on_track: 'success', at_risk: 'warning', off_track: 'danger' } as const;

/** «Project identity»: name, code, client, portfolio, manager, dates and duration, progress against plan, the stage and the health. */
export function OverviewIdentityCard({ project, months, onSettings }: { project: ProjectDto; months: number | null; onSettings: string }) {
  const { t, i18n } = useTranslation('projects');
  const stage = useStageLabel();
  const progress = Math.round(project.progress);
  return (
    <OverviewCard title={t('overview.identity.title')} to={onSettings} linkLabel={t('overview.identity.edit')} tour="overview-identity">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-x-6 gap-y-4">
        <Fact label={t('name')}>{project.name}</Fact>
        <Fact label={t('code')}><span dir="ltr">{project.zohoCode ?? '—'}</span></Fact>
        <Fact label={t('client')}>{project.client?.name ?? '—'}</Fact>
        <Fact label={t('portfolio')}>{named(i18n.language, project.portfolio)}</Fact>
        <Fact label={t('manager')}>{named(i18n.language, project.manager)}</Fact>
        <Fact label={t('settings.fromTo')}><span dir="ltr">{project.startDate ? formatDate(project.startDate) : '—'} ← {project.endDate ? formatDate(project.endDate) : '—'}</span></Fact>
        <Fact label={t('overview.identity.duration')}>{months === null ? '—' : t('overview.identity.months', { n: formatNumber(months) })}</Fact>
        <Fact label={t('progress')}>
          <span className="flex items-center gap-2"><ProgressBar value={progress} label={t('progress')} /><span dir="ltr" className="text-sm">{formatNumber(progress)}% / {formatNumber(Math.round(project.planned))}%</span></span>
        </Fact>
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge tone="info">{stage(project.stage)}</Badge>
        <Badge tone={TONE[project.health]}>{t(`healthOf.${project.health}`)}</Badge>
      </div>
    </OverviewCard>
  );
}
