import { PROJECT_STAGES, type PortfolioProjectRowDto, type PortfolioStatsDto } from '@arweqah-platform/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';
import { PortfolioHealthBar } from './portfolio-health';

const LATE_POINTS = 10;

/** Projects behind their plan by more than 10 points. */
export const lateCount = (projects: PortfolioProjectRowDto[]) => projects.filter((p) => p.planned - p.progress > LATE_POINTS).length;

/** How many of the projects sit in each of the five stages (zeros included). */
export const byStage = (projects: PortfolioProjectRowDto[]) => PROJECT_STAGES.map((s) => projects.filter((p) => p.stage === s.number).length);

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section aria-label={title} className="flex flex-col gap-3 rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5"><h2 className="text-base font-bold">{title}</h2>{children}</section>;
}

/** The two cards under the numbers of a portfolio: the health of its projects and the projects by stage. */
export function PortfolioOverview({ stats, projects }: { stats: PortfolioStatsDto; projects: PortfolioProjectRowDto[] }) {
  const { t, i18n } = useTranslation('portfolios');
  const counts = byStage(projects);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title={t('healthTitle')}>
        <PortfolioHealthBar stats={stats} />
        <p className="text-sm text-muted">{t('lateProjects', { count: lateCount(projects) })}</p>
      </Panel>
      <Panel title={t('byStage')}>
        <ul className="flex flex-col gap-2">
          {PROJECT_STAGES.map((s, i) => (
            <li key={s.number} className="flex items-center justify-between gap-3 text-sm">
              <span>{s.number + 1}. {i18n.language === 'ar' ? s.ar : s.en}</span>
              <Badge tone="neutral"><span dir="ltr">{counts[i]}</span></Badge>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
