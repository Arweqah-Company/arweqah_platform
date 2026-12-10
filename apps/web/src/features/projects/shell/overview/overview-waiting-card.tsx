import type { ProjectStagesDto } from '@arweqah-platform/shared';
import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Badge } from '@/shared/ui';
import { stageLinkTab } from '../stages/stage-link';
import { CardEmpty, OverviewCard } from './overview-card';

const SHOWN = 5;

/** «Waiting for you»: what is left of the current stage's list (to do or locked), the first five, with the total as a badge; a click goes to the place the item links to. */
export function OverviewWaitingCard({ projectId, data }: { projectId: string; data: ProjectStagesDto }) {
  const { t } = useTranslation('projects');
  const navigate = useNavigate();
  const left = (data.stages[data.current]?.items ?? []).filter((i) => i.state === 'todo' || i.state === 'locked');
  return (
    <OverviewCard title={t('overview.waiting.title')} action={left.length > 0 ? <Badge tone="warning">{left.length}</Badge> : undefined} tour="overview-waiting">
      {left.length === 0 ? (
        <CardEmpty>{t('overview.waiting.done')}</CardEmpty>
      ) : (
        <ul className="flex flex-col gap-1">
          {left.slice(0, SHOWN).map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => navigate(`/projects/${projectId}/${stageLinkTab(item)}`)} className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-sm hover:bg-neutral-50">
                <span>{item.name}</span>
                {item.state === 'locked' && <Lock className="size-4 text-muted" aria-label={t('overview.waiting.locked')} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </OverviewCard>
  );
}
