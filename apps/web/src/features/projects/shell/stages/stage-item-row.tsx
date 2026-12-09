import type { ProjectStageItemDto } from '@arweqah-platform/shared';
import { PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Badge, Button, RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useSkipItem, useTickItem } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { StageMark } from './stage-mark';
import { stageLinkTab, useStageLine } from './stage-link';

interface Props {
  projectId: string;
  item: ProjectStageItemDto;
  onSkip: (item: ProjectStageItemDto) => void;
  onEdit: (item: ProjectStageItemDto) => void;
  onDelete: (item: ProjectStageItemDto) => void;
}

function useRun() {
  const { t: tc } = useTranslation();
  return async (action: () => Promise<unknown>, done?: string) => {
    try {
      await action();
      if (done) toast.success(done);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
}

/** Undo buttons of a finished item: «Undo skip» for a skipped one, «Unmark» for a complete one. */
function UndoButtons({ projectId, item }: Pick<Props, 'projectId' | 'item'>) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const run = useRun();
  const tick = useTickItem(projectId);
  const skip = useSkipItem(projectId);
  if (item.state === 'skipped' && can(PROJECT_KEYS.stageSkip)) return <Button size="sm" variant="secondary" onClick={() => run(() => skip.mutateAsync({ itemId: item.id, skip: false, reason: null }), t('stages.unskipped'))}>{t('stages.unskip')}</Button>;
  if (item.state === 'done' && can(PROJECT_KEYS.tickItem)) return <Button size="sm" variant="secondary" onClick={() => run(() => tick.mutateAsync({ itemId: item.id, ticked: false }))}>{t('stages.untick')}</Button>;
  return null;
}

/** The buttons of an open item: waiting = mark + skip, locked = go + skip; each shown only with its key. */
function OpenButtons({ projectId, item, onSkip }: Pick<Props, 'projectId' | 'item' | 'onSkip'>) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const navigate = useNavigate();
  const run = useRun();
  const tick = useTickItem(projectId);
  if (item.state !== 'todo' && item.state !== 'locked') return null;
  return (
    <>
      {item.state === 'locked' && <Button size="sm" variant="ghost" onClick={() => navigate(`/projects/${projectId}/${stageLinkTab(item)}`)}>{t('stages.go')}</Button>}
      {item.state === 'todo' && can(PROJECT_KEYS.tickItem) && <Button size="sm" onClick={() => run(() => tick.mutateAsync({ itemId: item.id, ticked: true }))}>{t('stages.tick')}</Button>}
      {can(PROJECT_KEYS.stageSkip) && <Button size="sm" variant="ghost" onClick={() => onSkip(item)}>{t('stages.skip')}</Button>}
    </>
  );
}

/** One item of a stage list: its name, its link line, its state, and the buttons that state allows. */
export function StageItemRow({ projectId, item, onSkip, onEdit, onDelete }: Props) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const line = useStageLine();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-3 py-2.5">
      <span className="flex min-w-0 flex-col">
        <b className="flex flex-wrap items-center gap-2 text-sm">{item.name}{item.extra && <Badge tone="warning">{t('stages.extraBadge')}</Badge>}</b>
        <span className="text-xs text-muted">{line(item)}</span>
      </span>
      <span className="flex flex-wrap items-center gap-1.5">
        <StageMark state={item.state} />
        <UndoButtons projectId={projectId} item={item} />
        <OpenButtons projectId={projectId} item={item} onSkip={onSkip} />
        {item.extra && can(PROJECT_KEYS.stageExtra) && (
          <>
            <RowAction label={tc('actions.edit')} icon={PenLine} onClick={() => onEdit(item)} />
            <RowAction label={tc('actions.delete')} icon={TrashBin} danger onClick={() => onDelete(item)} />
          </>
        )}
      </span>
    </div>
  );
}
