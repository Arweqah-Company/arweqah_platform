import type { ProjectStagesDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { MoveStageButton } from '../stages/move-stage-button';
import { useStageNames } from '../stages/stage-names';
import { OverviewCard } from './overview-card';

const toneOf = (stage: number, current: number): string => (stage === current ? 'bg-link' : stage < current ? 'bg-green-400' : 'bg-neutral-200');

/** The «Project stages» card: the five stages with «N of M», the current one marked, a line and the move button. */
export function OverviewStagesCard({ projectId, data }: { projectId: string; data: ProjectStagesDto }) {
  const { t } = useTranslation('projects');
  const navigate = useNavigate();
  const names = useStageNames();
  return (
    <OverviewCard title={t('stages.stagesTitle')}>
      <div className="flex gap-2 overflow-x-auto py-1">
        {data.stages.map((s) => (
          <button key={s.stage} type="button" onClick={() => navigate(`/projects/${projectId}/settings?tab=stages`)} className={`min-w-24 flex-1 text-center text-xs text-muted ${s.stage === data.current ? 'font-bold text-fg' : ''}`}>
            <span className={`mb-1.5 block h-1.5 rounded-full ${toneOf(s.stage, data.current)}`} aria-hidden />
            {names(s.stage)}
            <br />
            {t('stages.stageOf', { n: s.done, m: s.total })}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted">{t('stages.currentLine', { stage: names(data.current) })}</span>
        <MoveStageButton projectId={projectId} stages={data} />
      </div>
    </OverviewCard>
  );
}
