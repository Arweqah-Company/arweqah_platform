import { CorePermission, PROJECT_STAGES, type PortfolioDetailsDto, type PortfolioProjectRowDto, type PortfolioStatsDto } from '@arweqah-platform/shared';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { usePermissions } from '@/core/permissions/can';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, DataTable, PageHeader, ProgressBar, StatTile, type Column } from '@/shared/ui';
import { usePortfolio } from './api';
import { PortfolioManagers } from './portfolio-managers';
import { PortfolioOverview } from './portfolio-overview';

const HEALTH_TONE = { on_track: 'success', at_risk: 'warning', off_track: 'danger' } as const;

function useProjectColumns(): Column<PortfolioProjectRowDto>[] {
  const { t, i18n } = useTranslation('portfolios');
  const stage = (n: number) => PROJECT_STAGES.find((s) => s.number === n)?.[i18n.language === 'ar' ? 'ar' : 'en'] ?? String(n);
  return [
    { id: 'name', header: t('project'), cell: (p) => <span className="font-medium">{p.name}</span> },
    { id: 'manager', header: t('projectManager'), cell: (p) => <span className="text-muted">{p.manager ?? '—'}</span> },
    { id: 'stage', header: t('stage'), cell: (p) => <Badge tone="info">{stage(p.stage)}</Badge> },
    { id: 'progress', header: t('progress'), cell: (p) => <div className="flex min-w-32 items-center gap-2"><ProgressBar value={p.progress} label={t('progress')} /><span dir="ltr" className="text-sm font-medium">{formatNumber(p.progress)}%</span></div> },
    { id: 'planned', header: t('planned'), cell: (p) => <span dir="ltr">{formatNumber(p.planned)}%</span> },
    { id: 'health', header: t('health'), cell: (p) => <Badge tone={HEALTH_TONE[p.health]}>{t(`healthOf.${p.health}`)}</Badge> },
    { id: 'contract', header: t('contractValue'), cell: (p) => <span dir="ltr">{formatNumber(p.contractValue)}</span> },
    { id: 'spent', header: t('spent'), cell: (p) => <span dir="ltr">{formatNumber(p.spent)}</span> },
  ];
}

/** The four numbers of the portfolio; blank for a person without the numbers key. */
function PortfolioNumbers({ stats }: { stats: PortfolioStatsDto | undefined }) {
  const { t } = useTranslation('portfolios');
  return (
    <section aria-label={t('numbers')} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatTile label={t('projects')} value={stats?.projects} hint={stats ? t('running', { count: stats.running }) : undefined} />
      <StatTile label={t('avgProgress')} value={stats ? `${formatNumber(stats.avgProgress)}%` : undefined} hint={stats ? t('againstPlan', { planned: formatNumber(stats.avgPlanned) }) : undefined} />
      <StatTile label={t('contractsSar')} value={stats ? formatNumber(stats.contractValue) : undefined} />
      <StatTile label={t('spentSar')} value={stats ? formatNumber(stats.spent) : undefined} hint={stats ? t('ofValue', { percent: formatNumber(stats.contractValue > 0 ? Math.round((stats.spent / stats.contractValue) * 100) : 0) }) : undefined} />
    </section>
  );
}

/** The title (the portfolio's name) and the path under it, in the language of the screen. */
function usePortfolioHeading(data: PortfolioDetailsDto | undefined): { title: string; description?: string } {
  const { t, i18n } = useTranslation('portfolios');
  const ar = i18n.language === 'ar';
  if (!data) return { title: t('title') };
  const title = ar ? data.nameAr : data.nameEn;
  const path = ar ? data.pathAr : data.pathEn;
  return { title, description: path === title ? undefined : path };
}

/** One portfolio: four numbers, the projects inside it and its managers. */
export function PortfolioPage() {
  const { t } = useTranslation('portfolios');
  const { id = '' } = useParams();
  const portfolio = usePortfolio(id);
  const { can } = usePermissions();
  const columns = useProjectColumns();
  const data = portfolio.data;
  const heading = usePortfolioHeading(data);
  const stats = can(CorePermission.PortfoliosStats) ? data?.stats : undefined;
  return (
    <div className="flex flex-col gap-5">
      <Link to="/projects/portfolios" className="inline-flex items-center gap-1 text-sm text-link hover:underline"><ArrowRight className="size-4 ltr:rotate-180" aria-hidden />{t('back')}</Link>
      <PageHeader {...heading} badge={data && <Badge tone="info">{t('badge')}</Badge>} />
      <PortfolioNumbers stats={stats} />
      {stats && data && <PortfolioOverview stats={stats} projects={data.projects} />}
      <DataTable<PortfolioProjectRowDto> title={t('portfolioProjects')} caption={t('portfolioProjects')} rows={data?.projects} isLoading={portfolio.isPending} error={portfolio.error} rowKey={(p) => p.id} columns={columns} />
      {data && <PortfolioManagers portfolio={data} portfolioName={heading.title} />}
    </div>
  );
}
