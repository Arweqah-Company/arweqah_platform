import type { TargetDetailDto, TargetWorkDto } from '@arweqah-platform/shared';
import { ArrowRight, Pencil, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, ConfirmDialog, SectionCard } from '@/shared/ui';
import { useDeleteTarget, useTarget } from '../../targets-api';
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

type Open = { kind: 'edit' } | { kind: 'work'; work: TargetWorkDto | null } | { kind: 'view'; work: TargetWorkDto } | { kind: 'quantity'; work: TargetWorkDto } | { kind: 'measure' } | { kind: 'delete' } | null;

function Facts({ target }: { target: TargetDetailDto }) {
  const { t, i18n } = useTranslation('projects');
  const facts: [string, string | null][] = [
    [t('targets.unit'), target.unit],
    [t('targets.period'), target.periodFrom || target.periodTo ? `${target.periodFrom ?? '…'} → ${target.periodTo ?? '…'}` : null],
    [t('targets.owner'), personName(target.owner, i18n.language) || null],
    [t('targets.source'), target.source === 'manual' ? t('targets.sourceManual') : null],
    [t('targets.note'), target.note || null],
  ];
  return <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium" dir={k === t('targets.period') ? 'ltr' : undefined}>{v}</dd></div>)}</dl>;
}

/** The page of one target: its facts and achieved value, its works, and (for a manually measured one) its measurements. */
export function TargetPage({ projectId, targetId, units, indicators, onBack }: { projectId: string; targetId: string; units: string[]; indicators: string[]; onBack: () => void }) {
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
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" onClick={onBack}><ArrowRight className="size-4 ltr:rotate-180" aria-hidden />{t('targets.back')}</Button>
        <h2 className="text-lg font-bold">{target.name}</h2>
        <KindBadge kind={target.kind} />
        <span className="ms-auto flex gap-2">
          {can(PROJECT_KEYS.targetEdit) && <Button variant="secondary" onClick={() => setOpen({ kind: 'edit' })}><Pencil className="size-4" aria-hidden />{tc('actions.edit')}</Button>}
          {can(PROJECT_KEYS.targetDelete) && <Button variant="danger" onClick={() => setOpen({ kind: 'delete' })}><Trash2 className="size-4" aria-hidden />{tc('actions.delete')}</Button>}
        </span>
      </div>
      <SectionCard id="target-achieved" title={t('targets.achieved')}>
        <div className="flex flex-col gap-4"><Achieved achieved={target.achieved} target={target.targetValue} unit={target.unit} percent={target.percent} /><Facts target={target} /></div>
      </SectionCard>
      <WorksCard projectId={projectId} target={target} onAdd={() => setOpen({ kind: 'work', work: null })} onView={(work) => setOpen({ kind: 'view', work })} onEdit={(work) => setOpen({ kind: 'work', work })} />
      {target.source === 'manual' && <MeasurementsCard projectId={projectId} target={target} onAdd={() => setOpen({ kind: 'measure' })} />}
      <Windows projectId={projectId} target={target} units={units} indicators={indicators} open={open} setOpen={setOpen} remove={async () => { try { await remove.mutateAsync(target.id); toast.success(t('targets.deleted')); onBack(); } catch (error) { toast.error(errorMessage(tc, error)); } }} />
    </section>
  );
}

function Windows({ projectId, target, units, indicators, open, setOpen, remove }: { projectId: string; target: TargetDetailDto; units: string[]; indicators: string[]; open: Open; setOpen: (o: Open) => void; remove: () => Promise<void> }) {
  const { t } = useTranslation('projects');
  const close = () => setOpen(null);
  const windows: Record<NonNullable<Open>['kind'], (o: never) => ReactNode> = {
    edit: () => <TargetFormDialog projectId={projectId} item={target} units={units} indicators={indicators} onClose={close} onSaved={close} />,
    work: (o: { work: TargetWorkDto | null }) => <WorkFormDialog projectId={projectId} target={target} work={o.work} onClose={close} />,
    view: (o: { work: TargetWorkDto }) => <WorkViewDialog projectId={projectId} work={o.work} onQuantity={() => setOpen({ kind: 'quantity', work: o.work })} onEdit={() => setOpen({ kind: 'work', work: o.work })} onClose={close} />,
    quantity: (o: { work: TargetWorkDto }) => <QuantityDialog projectId={projectId} work={o.work} onClose={close} />,
    measure: () => <MeasurementDialog projectId={projectId} target={target} onClose={close} />,
    delete: () => <ConfirmDialog open onOpenChange={(o) => !o && close()} tone="danger" title={t('targets.confirmDelete.title', { name: target.name })} description={t('targets.confirmDelete.body')} confirmLabel={t('targets.confirmDelete.action')} onConfirm={remove} />,
  };
  return open ? <>{windows[open.kind](open as never)}</> : null;
}
