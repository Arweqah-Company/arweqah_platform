import type { ProblemFixRunDto } from '@arweqah-platform/shared';
import { Check, Circle, Loader2, OctagonX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { stepStates, type StepState } from './stages';

const ICON_STYLE: Record<StepState, string> = { done: 'text-success', current: 'text-link', upcoming: 'text-muted', stopped: 'text-danger-text' };

function StepIcon({ state }: { state: StepState }) {
  const style = cn('size-5 shrink-0', ICON_STYLE[state]);
  if (state === 'done') return <Check className={style} aria-hidden />;
  if (state === 'current') return <Loader2 className={cn(style, 'animate-spin motion-reduce:animate-none')} aria-hidden />;
  return state === 'stopped' ? <OctagonX className={style} aria-hidden /> : <Circle className={style} aria-hidden />;
}

/** The steps of one run: a row on a wide screen, a column on a phone. The one now working is marked `aria-current="step"`, and every state is also written (never colour alone). */
export function FixStepper({ run }: { run: ProblemFixRunDto }) {
  const { t } = useTranslation('tickets');
  return (
    <ol aria-label={t('fix.stepsLabel')} className="grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
      {stepStates(run).map(({ step, state }) => (
        <li key={step} aria-current={state === 'current' ? 'step' : undefined} className={cn('flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm', state === 'current' ? 'border-link bg-petrol-50 font-bold text-link' : 'border-neutral-200 bg-neutral-50', state === 'upcoming' && 'text-muted')}>
          <StepIcon state={state} />
          <span className="flex flex-col">
            <span>{t(`fix.step.${step}`)}</span>
            <span className="text-xs font-normal text-muted">{t(`fix.stepState.${state}`)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
