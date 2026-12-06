import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Alert } from '@/shared/ui';
import { useProjectStages } from '../../api';
import { useProjectKeys } from '../project-access';
import { MoveStageButton } from '../stages/move-stage-button';
import { useStageNames } from '../stages/stage-names';
import { OverviewTargetsCard } from './overview-targets-card';

/** Overview, release 1: the «Project stages» card (the five stages with «N of M», the current one marked, a line and the move button). The other cards come with their releases. */
export function OverviewTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const navigate = useNavigate();
  const names = useStageNames();
  const { can, ready } = useProjectKeys(projectId);
  const allowed = can('projects.overview.view_stages');
  const stages = useProjectStages(projectId, allowed);
  if (!ready) return <div role="status" className="h-24 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('shell.tab.overview')} />;
  if (!allowed || !stages.data) return allowed ? <div role="status" className="h-24 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('shell.tab.overview')} /> : <Alert tone="info">{t('overview.noAccess')}</Alert>;
  const data = stages.data;
  return (
    <div className="flex flex-col gap-4">
      <section aria-label={t('stages.stagesTitle')} className="flex flex-col gap-3 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
        <h2 className="text-lg font-bold">{t('stages.stagesTitle')}</h2>
        <div className="flex gap-2 overflow-x-auto py-1">
          {data.stages.map((s) => {
            const tone = s.stage === data.current ? 'bg-link' : s.stage < data.current ? 'bg-green-400' : 'bg-neutral-200';
            return (
              <button key={s.stage} type="button" onClick={() => navigate(`/projects/${projectId}/settings?tab=stages`)} className={`min-w-24 flex-1 text-center text-xs text-muted ${s.stage === data.current ? 'font-bold text-fg' : ''}`}>
                <span className={`mb-1.5 block h-1.5 rounded-full ${tone}`} aria-hidden />
                {names(s.stage)}
                <br />
                {t('stages.stageOf', { n: s.done, m: s.total })}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted">{t('stages.currentLine', { stage: names(data.current) })}</span>
          <MoveStageButton projectId={projectId} stages={data} />
        </div>
      </section>
      <OverviewTargetsCard projectId={projectId} />
    </div>
  );
}
