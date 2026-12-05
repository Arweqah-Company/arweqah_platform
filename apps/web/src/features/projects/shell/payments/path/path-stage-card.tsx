import type { PathStageDto, PathStepDto } from '@arweqah-platform/shared';
import { CircleCheck, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, ProgressBar } from '@/shared/ui';
import { formatDateTime } from '@/shared/lib/format-date';
import { cn } from '@/shared/lib/cn';
import { useBillingText } from './billing-text';

export type StepAction = { kind: 'do' | 'attach' | 'skip' | 'undo' | 'revise'; step: string };

const TONE = { done: 'success', next: 'info', optional: 'warning', later: 'neutral' } as const;

const openLabel = (step: PathStepDto, attach: boolean): string => (attach ? 'payments.path.attach' : step.status === 'optional' ? 'payments.path.confirm' : 'payments.path.approve');

function StepButtons({ step, attach, onAct, canRevise }: { step: PathStepDto; attach: boolean; onAct: (a: StepAction) => void; canRevise: boolean }) {
  const { t } = useTranslation('projects');
  const open = (step.status === 'next' || step.status === 'optional') && step.canDo;
  const items = [
    { on: open, label: t(openLabel(step, attach)), kind: attach ? 'attach' : 'do', primary: true },
    { on: open && step.status === 'optional', label: t('payments.path.skip'), kind: 'skip', primary: false },
    { on: step.id === 'd4' && canRevise && step.status !== 'later', label: t('payments.path.revise'), kind: 'revise', primary: false },
  ] as const;
  return (
    <span className="flex flex-wrap items-center gap-2">
      {items.filter((i) => i.on).map((i) => <Button key={i.kind} size="sm" variant={i.primary ? 'primary' : 'secondary'} onClick={() => onAct({ kind: i.kind, step: step.id })}>{i.label}</Button>)}
      {step.status === 'done' && step.canUndo && <Button size="icon" variant="ghost" aria-label={t('payments.path.undo')} title={t('payments.path.undo')} onClick={() => onAct({ kind: 'undo', step: step.id })}><Undo2 className="size-4" aria-hidden /></Button>}
    </span>
  );
}

function StepLine({ step, onAct, canRevise }: { step: PathStepDto; onAct: (a: StepAction) => void; canRevise: boolean }) {
  const { t } = useTranslation('projects');
  const text = useBillingText();
  const info = text.step(step.id);
  const who = step.doneBy ? text.personName(step.doneBy) : null;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200/70 py-2 last:border-0">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2"><b className="text-sm">{info.name}</b><Badge tone={TONE[step.status]}>{t(`payments.path.step.${step.status}`)}</Badge></span>
        <span className="text-xs text-muted">{t('payments.path.byRole', { role: info.role })}</span>
        {step.doneAt && <span className="text-xs text-muted">{[who, formatDateTime(step.doneAt), step.fileName, step.manual ? t('payments.path.manual') : null, step.skipped ? t('payments.path.skipped') : null].filter(Boolean).join(' · ')}</span>}
      </span>
      <StepButtons step={step} attach={info.attach} onAct={onAct} canRevise={canRevise} />
    </li>
  );
}

/** One stage of the path: its name and status, a bar of the deliverables for the first one, and its steps with their buttons. */
export function PathStageCard({ stage, position, onAct, canRevise }: { stage: PathStageDto; position: number; onAct: (a: StepAction) => void; canRevise: boolean }) {
  const { t } = useTranslation('projects');
  const text = useBillingText();
  const info = text.stage(stage.id);
  const d = stage.deliverables;
  return (
    <section aria-label={info.name} className={cn('rounded-2xl border p-3', stage.status === 'current' ? 'border-link bg-petrol-50/40' : 'border-neutral-200 bg-white')}>
      <header className="flex flex-wrap items-center gap-2">
        {stage.status === 'done' && <CircleCheck className="size-4 text-success" aria-hidden />}
        <h3 className="font-heading text-sm font-bold">{position}. {info.name}</h3>
        <Badge tone={stage.status === 'done' ? 'success' : stage.status === 'current' ? 'info' : 'neutral'}>{t(`payments.path.stage.${stage.status}`)}</Badge>
        {stage.manual && <span className="text-xs text-muted">{t('payments.path.manual')}</span>}
      </header>
      {info.note && <p className="mt-1 text-xs text-muted">{info.note}</p>}
      {d && (
        <div className="mt-2 flex flex-col gap-1">
          <span className="text-sm">{t('payments.path.delivLine', { done: d.done, total: d.total })}</span>
          <ProgressBar className="w-full" tone="green" value={(d.done / Math.max(1, d.total)) * 100} label={t('payments.path.delivLine', { done: d.done, total: d.total })} />
          {stage.status !== 'done' && <Badge tone="warning">{t('payments.path.awaitingPlan')}</Badge>}
        </div>
      )}
      {stage.steps.length > 0 && <ul className="mt-2">{stage.steps.map((s) => <StepLine key={s.id} step={s} onAct={onAct} canRevise={canRevise} />)}</ul>}
    </section>
  );
}
