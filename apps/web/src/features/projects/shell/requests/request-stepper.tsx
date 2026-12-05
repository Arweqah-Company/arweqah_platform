import { projectRequestFlow, type ProjectRequestDto } from '@arweqah-platform/shared';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

/** The steps of the request in order: the ones passed ticked, the current one marked, with who holds each. */
export function RequestStepper({ request }: { request: ProjectRequestDto }) {
  const { t } = useTranslation('projects');
  const flow = projectRequestFlow(request.origin, request.type);
  return (
    <ol aria-label={t('requests.stepsLabel')} className="grid gap-2 sm:grid-flow-col sm:auto-cols-fr">
      {flow.map((step, i) => {
        const passed = i < request.step || (!request.holder && !request.cancelled);
        const current = i === request.step && !!request.holder;
        return (
          <li key={step.key} aria-current={current ? 'step' : undefined} className={cn('flex items-center gap-2 rounded-xl border p-2 text-sm', current ? 'border-link bg-petrol-50' : 'border-neutral-200', request.cancelled && 'opacity-60')}>
            <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-xs', passed ? 'bg-primary text-on-primary' : 'bg-neutral-50 text-muted')}>{passed ? <Check className="size-3.5" aria-hidden /> : i + 1}</span>
            <span className="flex flex-col"><b>{t(`requests.step.${step.key}`)}</b>{step.holder && <small className="text-muted">{t('requests.heldBy', { who: t(`requests.holder.${step.holder}`) })}</small>}</span>
          </li>
        );
      })}
    </ol>
  );
}
