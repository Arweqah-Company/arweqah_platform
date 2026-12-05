import type { ProjectStageItemDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatNumber } from '@/shared/lib/format-number';
import { Alert, Badge, Button, ConfirmDialog, ProgressBar } from '@/shared/ui';
import { useDeleteExtraItem, useProjectStages } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { ExtraDialog } from './extra-dialog';
import { MoveStageButton } from './move-stage-button';
import { SkipDialog } from './skip-dialog';
import { StageItemRow } from './stage-item-row';
import { useStageNames } from './stage-names';

type Open = { kind: 'skip'; item: ProjectStageItemDto } | { kind: 'extra'; stage: number; item: ProjectStageItemDto | null } | { kind: 'delete'; item: ProjectStageItemDto } | null;

/** Settings → «Stages and lists»: a card per stage with its progress, its items and their buttons, «+ exceptional item», and the move button on the current stage. */
export function StagesTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const names = useStageNames();
  const stages = useProjectStages(projectId, true);
  const remove = useDeleteExtraItem(projectId);
  const [open, setOpen] = useState<Open>(null);
  const confirmDelete = async () => {
    if (open?.kind !== 'delete') return;
    try {
      await remove.mutateAsync(open.item.id);
      toast.success(t('stages.extraDeleted'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
    setOpen(null);
  };
  if (stages.error) return <Alert tone="danger">{errorMessage(tc, stages.error)}</Alert>;
  if (!stages.data) return <div role="status" className="h-40 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('settings.tab.stages')} />;
  const data = stages.data;
  return (
    <div className="flex flex-col gap-4">
      <Alert tone="info">{t('stages.alert')}</Alert>
      {data.stages.map((s) => (
        <section key={s.stage} aria-label={names(s.stage)} className="flex flex-col gap-3 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold">{names(s.stage)} {s.stage === data.current ? <Badge tone="info">{t('stages.currentStage')}</Badge> : <Badge tone="neutral">{t(s.stage < data.current ? 'stages.past' : 'stages.next')}</Badge>}</h2>
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">{t(s.skipped ? 'stages.countSkipped' : 'stages.count', { done: formatNumber(s.done), total: formatNumber(s.total), skipped: formatNumber(s.skipped) })}</span>
              {can(PROJECT_KEYS.stageExtra) && <Button size="sm" variant="secondary" onClick={() => setOpen({ kind: 'extra', stage: s.stage, item: null })}><Plus className="size-4" aria-hidden />{t('stages.addExtra')}</Button>}
              {s.stage === data.current && <MoveStageButton projectId={projectId} stages={data} />}
            </span>
          </div>
          <div className="flex items-center gap-2"><ProgressBar tone="green" value={s.total ? (s.done / s.total) * 100 : 0} label={names(s.stage)} className="w-full" /><span dir="ltr" className="text-xs text-muted">{formatNumber(s.total ? Math.round((s.done / s.total) * 100) : 0)}%</span></div>
          <div className="flex flex-col gap-2">
            {s.items.map((item) => <StageItemRow key={item.id} projectId={projectId} item={item} onSkip={(i) => setOpen({ kind: 'skip', item: i })} onEdit={(i) => setOpen({ kind: 'extra', stage: s.stage, item: i })} onDelete={(i) => setOpen({ kind: 'delete', item: i })} />)}
            {s.items.length === 0 && <p className="text-sm text-muted">{t('stages.noItems')}</p>}
          </div>
        </section>
      ))}
      {open?.kind === 'skip' && <SkipDialog projectId={projectId} item={open.item} onClose={() => setOpen(null)} />}
      {open?.kind === 'extra' && <ExtraDialog projectId={projectId} item={open.item} stage={open.stage} onClose={() => setOpen(null)} />}
      <ConfirmDialog open={open?.kind === 'delete'} onOpenChange={(o) => !o && setOpen(null)} tone="danger" title={t('stages.extraDeleteTitle')} description={t('stages.extraDeleteBody', { name: open?.kind === 'delete' ? open.item.name : '' })} confirmLabel={tc('actions.delete')} onConfirm={confirmDelete} />
    </div>
  );
}
