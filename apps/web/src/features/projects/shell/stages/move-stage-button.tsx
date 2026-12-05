import type { ProjectStagesDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Badge, Button } from '@/shared/ui';
import { useMoveStage } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { useStageNames } from './stage-names';

const LAST = 4;

/** «Move to <next>»: primary once the current list is finished, secondary with «N left» while items remain; «Last stage» badge at the end. Forward only; shown with the move key. */
export function MoveStageButton({ projectId, stages }: { projectId: string; stages: ProjectStagesDto }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const names = useStageNames();
  const move = useMoveStage(projectId);
  const current = stages.current;
  if (current >= LAST) return <Badge tone="neutral">{t('stages.lastStage')}</Badge>;
  if (!can(PROJECT_KEYS.moveStage)) return null;
  const list = stages.stages[current];
  const left = list ? list.items.filter((i) => i.state === 'todo' || i.state === 'locked').length : 0;
  const submit = async () => {
    try {
      const result = await move.mutateAsync();
      const skipped = result?.skipped ?? 0;
      toast.success(skipped > 0 ? t('stages.movedSkipped', { stage: names(current + 1), n: skipped }) : t('stages.moved', { stage: names(current + 1) }));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant={left === 0 ? 'primary' : 'secondary'} disabled={move.isPending} onClick={submit}>{t('stages.moveTo', { stage: names(current + 1) })}</Button>
      {left > 0 && <span className="text-xs text-muted">{t('stages.leftHint', { n: left })}</span>}
    </span>
  );
}
