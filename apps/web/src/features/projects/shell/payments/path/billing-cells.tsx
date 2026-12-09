import type { PaymentBillingDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge, Button } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { useBillingText } from './billing-text';

const DOTS = [1, 2, 3, 4, 5];

/** «N. stage name» (or «Done») with five progress dots under it: the ones passed green, the current one petrol. */
export function BillingStageCell({ billing }: { billing: PaymentBillingDto }) {
  const { t } = useTranslation('projects');
  const text = useBillingText();
  const done = billing.current === 'done';
  return (
    <div className="flex flex-col gap-1.5">
      <Badge tone={done ? 'success' : 'info'}>{billing.current === 'done' ? t('payments.path.stageDone') : `${billing.position}. ${text.stage(billing.current).name}`}</Badge>
      <span className="flex gap-1" aria-hidden>
        {DOTS.map((n) => <span key={n} className={cn('size-1.5 rounded-full', done || n < billing.position ? 'bg-green-400' : n === billing.position ? 'bg-petrol-800' : 'bg-neutral-200')} />)}
      </span>
    </div>
  );
}

/** What comes next: «waiting for the deliverables (x of y)» in the first stage, else the step, its role and a button (approve or attach) for whoever holds its key; the button opens the payment path. */
export function NextStepCell({ billing, onOpen }: { billing: PaymentBillingDto; onOpen: () => void }) {
  const { t } = useTranslation('projects');
  const text = useBillingText();
  if (billing.current === 'done') return <span className="text-muted">—</span>;
  if (!billing.next) return <span className="text-sm text-muted">{t('payments.path.waitingDeliverables', { done: billing.deliverables.done, total: billing.deliverables.total })}</span>;
  const step = text.step(billing.next.id);
  return (
    <div className="flex flex-col items-start gap-1">
      <b className="text-sm">{step.name}</b>
      <span className="text-xs text-muted">{step.role}</span>
      {billing.next.canDo && <Button size="sm" onClick={(e) => { e.stopPropagation(); onOpen(); }}>{t(step.attach ? 'payments.path.attach' : 'payments.path.approve')}</Button>}
    </div>
  );
}
