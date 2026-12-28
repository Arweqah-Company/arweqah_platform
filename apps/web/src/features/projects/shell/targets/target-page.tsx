import type { TargetDetailDto, TargetWorkDto } from '@arweqah-platform/shared';
import { ArrowRight, Pencil, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, ConfirmDialog } from '@/shared/ui';
import { useDeleteTarget, useDeleteWork, useTarget } from '../../targets-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { MeasurementsCard } from './measurements-card';
import { MeasurementDialog } from './measurement-dialog';
import { QuantityDialog } from './quantity-dialog';
import { Achieved, KindBadge } from './target-badges';
import { TargetFormDialog } from './target-form-dialog';
import { personName } from './targets-model';
import { WorkFormDialog } from './work-form-dialog';
import { WorkViewDialog } from './work-view-dialog';
import { WorksCard } from './works-card';
import { ItemTasks } from '../item-tasks';

type Open = { kind: 'edit' } | { kind: 'work'; work: TargetWorkDto | null } | { kind: 'view'; work: TargetWorkDto } | { kind: 'dropWork'; work: TargetWorkDto } | { kind: 'quantity'; work: TargetWorkDto } | { kind: 'measure' } | { kind: 'delete' } | null;

function Facts({ target }: { target: TargetDetailDto }) {
  const { t, i18n } = useTranslation('projects');
  const facts: [string, string | null][] = [
    [t('targets.unit'), target.unit],
    [t('targets.period'), target.periodFrom || target.periodTo ? `${target.periodFrom ?? '…'} → ${target.periodTo ?? '…'}` : null],
    [t('targets.owner'), personName(target.owner, i18n.language) || null],
    [t('targets.source'), target.source === 'manual' ? t('targets.sourceManual') : null],
    [t('targets.note'), target.note || null],
    [t('targets.share'), t(target.sharedWithOwner ? 'targets.shareYes' : 'targets.shareNo')],
  ];
  return <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="whitespace-nowrap font-medium" dir={k === t('targets.period') ? 'ltr' : undefined}>{v}</dd></div>)}</dl>;
}

/** The page of one target: its facts and achieved value, its works, and (for a manually measured one) its measurements. */
export function TargetPage({ projectId, targetId, units, onBack }: { projectId: string; targetId: string; units: string[]; onBack: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const query = useTarget(projectId, targetId);
  const remove = useDeleteTarget(projectId);
  const [open, setOpen] = useState<Open>(null);
  const target = query.data;
  if (query.error) return <Alert tone="danger">{errorMessage(tc, query.error)}</Alert>;
  if (!target) return <div role="status" className="h-40 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('targets.loading')} />;
  return (
    <section aria-label={target.name} className="flex flex-col gap-4" data-tour="project-targets-page">
      <Button variant="ghost" className="self-start" onClick={onBack}><ArrowRight className="size-4 ltr:rotate-180" aria-hidden />{t('targets.back')}</Button>
      <div className="flex flex-wrap items-start justify-between gap-6 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold">{target.name}</h2>
            <KindBadge kind={target.kind} />
            {can(PROJECT_KEYS.targetEdit) && <Button variant="secondary" size="sm" onClick={() => setOpen({ kind: 'edit' })}><Pencil className="size-4" aria-hidden />{tc('actions.edit')}</Button>}
            {can(PROJECT_KEYS.targetDelete) && <Button variant="danger" size="sm" onClick={() => setOpen({ kind: 'delete' })}><Trash2 className="size-4" aria-hidden />{tc('actions.delete')}</Button>}
          </div>
          <Facts target={target} />
        </div>
        <Achieved achieved={target.achieved} target={target.targetValue} unit={target.unit} percent={target.percent} />
      </div>
      <WorksCard projectId={projectId} target={target} onAdd={() => setOpen({ kind: 'work', work: null })} onView={(work) => setOpen({ kind: 'view', work })} />
      {target.source === 'manual' && <MeasurementsCard projectId={projectId} target={target} onAdd={() => setOpen({ kind: 'measure' })} />}
      <ItemTasks projectId={projectId} kind="target" id={target.id} />
      <Windows projectId={projectId} target={target} units={units} open={open} setOpen={setOpen} remove={async () => { try { await remove.mutateAsync(target.id); toast.success(t('targets.deleted')); onBack(); } catch (error) { toast.error(errorMessage(tc, error)); } }} />
    </section>
  );
}

function Windows({ projectId, target, units, open, setOpen, remove }: { projectId: string; target: TargetDetailDto; units: string[]; open: Open; setOpen: (o: Open) => void; remove: () => Promise<void> }) {
  const { t } = useTranslation('projects');
  const close = () => setOpen(null);
  const windows: Record<NonNullable<Open>['kind'], (o: never) => ReactNode> = {
    edit: () => <TargetFormDialog projectId={projectId} item={target} units={units} onClose={close} onSaved={close} />,
    work: (o: { work: TargetWorkDto | null }) => <WorkFormDialog projectId={projectId} target={target} work={o.work} onClose={close} />,
    view: (o: { work: TargetWorkDto }) => <WorkViewDialog projectId={projectId} work={o.work} onQuantity={() => setOpen({ kind: 'quantity', work: o.work })} onEdit={() => setOpen({ kind: 'work', work: o.work })} onDelete={() => setOpen({ kind: 'dropWork', work: o.work })} onClose={close} />,
    dropWork: (o: { work: TargetWorkDto }) => <DropWork projectId={projectId} work={o.work} onClose={close} />,
    quantity: (o: { work: TargetWorkDto }) => <QuantityDialog projectId={projectId} work={o.work} onClose={close} />,
    measure: () => <MeasurementDialog projectId={projectId} target={target} onClose={close} />,
    delete: () => <ConfirmDialog open onOpenChange={(o) => !o && close()} tone="danger" title={t('targets.confirmDelete.title', { name: target.name })} description={t('targets.confirmDelete.body')} confirmLabel={t('targets.confirmDelete.action')} onConfirm={remove} />,
  };
  return open ? <>{windows[open.kind](open as never)}</> : null;
}

/** Asks before a work is deleted (from its window). */
function DropWork({ projectId, work, onClose }: { projectId: string; work: TargetWorkDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const remove = useDeleteWork(projectId);
  const drop = async () => {
    try {
      await remove.mutateAsync(work.id);
      toast.success(t('targets.work.deleted'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return <ConfirmDialog open onOpenChange={(o) => !o && onClose()} tone="danger" title={t('targets.work.confirmDelete', { name: work.name })} confirmLabel={tc('actions.delete')} onConfirm={drop} />;
}
