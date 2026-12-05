import type { PaymentPathDto } from '@arweqah-platform/shared';
import { Printer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDate, formatDateTime } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Alert, Button, Dialog, DialogFooter, FormField, Select } from '@/shared/ui';
import { usePathCall, usePaymentPath } from '../../../api';
import { AttachStepDialog } from './attach-step-dialog';
import { useBillingText } from './billing-text';
import { PathStageCard, type StepAction } from './path-stage-card';
import { PrintDialog } from './print-dialog';
import { ReviseDraftDialog } from './revise-draft-dialog';

type Sub = { kind: 'attach'; step: string } | { kind: 'revise' } | { kind: 'print'; doc: 'draft' | 'invoice' } | null;

function Summary({ path }: { path: PaymentPathDto }) {
  const { t } = useTranslation('projects');
  const rows: [string, string][] = [[t('payments.pay.percent'), `${formatNumber(path.percent)}%`], [t('payments.pay.amount'), path.amount === null ? '—' : formatNumber(path.amount)], [t('payments.pay.due'), path.dueOn ? formatDate(path.dueOn) : '—'], [t('payments.pay.deliverables'), path.deliverables.map((d) => d.code).join(', ') || '—']];
  return <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{rows.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="text-sm font-bold" dir="ltr">{v}</dd></div>)}</dl>;
}

function StageSelect({ path, onPick, busy }: { path: PaymentPathDto; onPick: (stage: string) => void; busy: boolean }) {
  const { t } = useTranslation('projects');
  const text = useBillingText();
  if (!path.canSetStage) return null;
  return (
    <FormField label={t('payments.path.stageNow')} hint={t('payments.path.stageHint')}>
      {(p) => (
        <Select id={p.id} aria-label={t('payments.path.stageNow')} value={path.current} disabled={busy} onChange={(e) => onPick(e.target.value)}>
          {path.stages.map((s, i) => <option key={s.id} value={s.id}>{`${i + 1}. ${text.stage(s.id).name}`}</option>)}
          <option value="done">{t('payments.path.allDone')}</option>
        </Select>
      )}
    </FormField>
  );
}

function Revisions({ path }: { path: PaymentPathDto }) {
  const { t } = useTranslation('projects');
  const text = useBillingText();
  if (path.revisions.length === 0) return null;
  return (
    <section aria-label={t('payments.path.revisions')} className="rounded-2xl border border-neutral-200 p-3">
      <h3 className="font-heading text-sm font-bold">{t('payments.path.revisions')}</h3>
      <ul className="mt-2 flex flex-col gap-1">{path.revisions.map((r) => <li key={r.at} className="text-sm">{r.reason}<span className="text-xs text-muted"> · {r.by ? text.personName(r.by) : '—'} · {formatDateTime(r.at)}</span></li>)}</ul>
    </section>
  );
}

/** What the dialog does: one write on the path with its message, and the buttons of a step turned into a write or a window. */
function usePathActions(projectId: string, paymentId: string, setSub: (s: Sub) => void) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = usePathCall(projectId, paymentId);
  const run = async (action: Parameters<typeof call.mutateAsync>[0], done: string) => {
    try {
      await call.mutateAsync(action);
      toast.success(t(done));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const act = (a: StepAction) => {
    if (a.kind === 'attach' || a.kind === 'revise') return setSub(a.kind === 'attach' ? { kind: 'attach', step: a.step } : { kind: 'revise' });
    if (a.kind === 'undo') return void run({ kind: 'undo', step: a.step }, 'payments.path.undone');
    return void run({ kind: 'complete', step: a.step, body: a.kind === 'skip' ? { skip: true } : {} }, 'payments.path.stepDone');
  };
  return { act, busy: call.isPending, move: (stage: string) => void run({ kind: 'stage', body: { stage: stage as 'done' } }, 'payments.path.staged') };
}

const printFlags = (path: PaymentPathDto | undefined) => ({ canDraft: !!path?.canPrintDraft, canInvoice: !!path?.canPrintInvoice });

function PathWindows({ ids, sub, path, onClose }: { ids: { projectId: string; paymentId: string }; sub: Sub; path: PaymentPathDto | undefined; onClose: () => void }) {
  const { t } = useTranslation('projects');
  if (sub?.kind === 'attach') return <AttachStepDialog {...ids} step={sub.step} name={t('payments.path.attachTitle')} onClose={onClose} />;
  if (sub?.kind === 'revise') return <ReviseDraftDialog {...ids} onClose={onClose} />;
  if (sub?.kind === 'print') return <PrintDialog {...ids} {...printFlags(path)} initial={sub.doc} onClose={onClose} />;
  return null;
}

function PathFooter({ path, setSub, onClose }: { path: PaymentPathDto | undefined; setSub: (s: Sub) => void; onClose: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <DialogFooter>
      {path?.canPrintDraft && <Button variant="secondary" onClick={() => setSub({ kind: 'print', doc: 'draft' })}><Printer className="size-4" aria-hidden />{t('payments.path.printDraft')}</Button>}
      {path?.canPrintInvoice && <Button variant="secondary" onClick={() => setSub({ kind: 'print', doc: 'invoice' })}><Printer className="size-4" aria-hidden />{t('payments.path.printInvoice')}</Button>}
      <Button variant="secondary" onClick={onClose}>{t('payments.change.close')}</Button>
    </DialogFooter>
  );
}

/** «<Payment> · Billing path»: the stages in the project's order, each step with who did it and when, the buttons the caller's keys allow, the move to a stage, and the print buttons. */
export function PaymentPathDialog({ projectId, paymentId, name, onClose }: { projectId: string; paymentId: string; name: string; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { data: path, isError } = usePaymentPath(projectId, paymentId);
  const [sub, setSub] = useState<Sub>(null);
  const actions = usePathActions(projectId, paymentId, setSub);
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t('payments.path.title', { name })}>
      {isError && <Alert tone="danger">{tc('errors.generic')}</Alert>}
      {!path && !isError && <div role="status" className="h-40 animate-pulse rounded-2xl bg-neutral-50" />}
      {path && (
        <div className="grid gap-3">
          <Summary path={path} />
          <StageSelect path={path} busy={actions.busy} onPick={actions.move} />
          {path.stages.map((s, i) => <PathStageCard key={s.id} stage={s} position={i + 1} onAct={actions.act} canRevise={path.canRevise} />)}
          <Revisions path={path} />
        </div>
      )}
      <PathFooter path={path} setSub={setSub} onClose={onClose} />
      <PathWindows ids={{ projectId, paymentId }} sub={sub} path={path} onClose={() => setSub(null)} />
    </Dialog>
  );
}
