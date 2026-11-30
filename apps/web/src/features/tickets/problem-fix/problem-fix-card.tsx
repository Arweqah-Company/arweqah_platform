import type { ProblemFixRunDto, ProblemFixTicketDto, TicketDto } from '@arweqah-platform/shared';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { usePermissions } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDateTime } from '@/shared/lib/format-date';
import { Alert, Button, ConfirmDialog } from '@/shared/ui';
import { useProblemFixState, useStopProblemFix } from './api';
import { FixModeBadge, FixStatusBadge } from './problem-fix-badges';
import { FixLinks } from './problem-fix-links';
import { ProblemFixStartDialog } from './problem-fix-start-dialog';
import { FixStepper } from './problem-fix-stepper';
import { PROBLEM_FIX_KEYS } from './keys';
import { isActive } from './stages';

const ENDED_BADLY = ['needs_human', 'failed', 'live_deploy_failed', 'completed_with_warning'];

function Facts({ run }: { run: ProblemFixRunDto }) {
  const { t } = useTranslation('tickets');
  const facts: [string, string][] = [
    [t('fix.startedBy'), run.startedByName || '—'],
    [t('fix.startedAt'), formatDateTime(run.startedAt)],
    [t('fix.finishedAt'), run.finishedAt ? formatDateTime(run.finishedAt) : '—'],
  ];
  return <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">{facts.map(([label, value]) => <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="text-sm font-bold">{value}</dd></div>)}</dl>;
}

/** «Stop»: asks first, because the workflow cannot be called back and a merge that already happened stays. */
function StopRun({ ticketId, run }: { ticketId: string; run: ProblemFixRunDto }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const stop = useStopProblemFix(ticketId);
  const [open, setOpen] = useState(false);
  const confirm = async () => {
    try {
      await stop.mutateAsync(run.id);
      toast.success(t('fix.stop.done'));
      setOpen(false);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{t('fix.stop.button')}</Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} tone="danger" busy={stop.isPending} title={t('fix.stop.title')} description={t('fix.stop.description')} confirmLabel={t('fix.stop.confirm')} onConfirm={confirm} />
    </>
  );
}

function History({ runs }: { runs: ProblemFixRunDto[] }) {
  const { t } = useTranslation('tickets');
  if (runs.length === 0) return null;
  return (
    <details className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
      <summary className="cursor-pointer text-sm font-bold">{t('fix.history', { count: runs.length })}</summary>
      <ul className="mt-3 flex flex-col gap-3">
        {runs.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span dir="ltr" className="text-muted">{formatDateTime(r.startedAt)}</span>
              <FixModeBadge mode={r.mode} />
              <FixStatusBadge status={r.status} />
              {r.outcome && <span className="text-muted">{t(`fix.outcome.${r.outcome}`)}</span>}
            </div>
            <FixLinks run={r} />
          </li>
        ))}
      </ul>
    </details>
  );
}

function Header({ run, state, ticket }: { run: ProblemFixRunDto | undefined; state: ProblemFixTicketDto; ticket: TicketDto }) {
  const { t } = useTranslation('tickets');
  const { can } = usePermissions();
  const [starting, setStarting] = useState(false);
  const canStart = state.available && can(PROBLEM_FIX_KEYS.start);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles className="size-5 text-link" aria-hidden />
        <h2 className="text-lg font-bold">{t('fix.title')}</h2>
        {run && <FixModeBadge mode={run.mode} />}
        {run && <FixStatusBadge status={run.status} />}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {run && isActive(run.status) && can(PROBLEM_FIX_KEYS.stop) && <StopRun ticketId={ticket.id} run={run} />}
        {canStart && <Button onClick={() => setStarting(true)}>{t('fix.start.button')}</Button>}
      </div>
      {starting && <ProblemFixStartDialog ticket={ticket} mode={state.mode} onClose={() => setStarting(false)} />}
    </div>
  );
}

function RunBody({ run }: { run: ProblemFixRunDto }) {
  const { t } = useTranslation('tickets');
  return (
    <>
      <div aria-live="polite" className="flex flex-col gap-4">
        <FixStepper run={run} />
        <Facts run={run} />
        <FixLinks run={run} />
      </div>
      {run.error && ENDED_BADLY.includes(run.status) && <Alert tone={run.status === 'completed_with_warning' ? 'warning' : 'danger'}><span className="block font-bold">{t('fix.reason')}</span><span className="block whitespace-pre-wrap break-words">{run.error}</span></Alert>}
      {run.status === 'cancelled' && <p className="text-sm text-muted">{t('fix.cancelledNote')}</p>}
    </>
  );
}

/** A ticket that never had a run and cannot have one now (not a report, the fix off, GitHub not connected) shows nothing; a closed report says why. */
const showsCard = (state: ProblemFixTicketDto, run: ProblemFixRunDto | undefined): boolean => !!run || state.available || state.reason === 'closed';

/**
 * «Solve with Claude» on a problem report: the button, the steps of the run, its pull requests and the reason it stopped, and the earlier tries.
 * Shown to whoever holds the card's key, and only on a ticket that has had a run or can have one now; asked again every 15 seconds while a run is active.
 */
export function ProblemFixCard({ ticket }: { ticket: TicketDto }) {
  const { t } = useTranslation('tickets');
  const canView = usePermissions().can(PROBLEM_FIX_KEYS.view);
  const state = useProblemFixState(ticket.id, canView).data;
  const run = state ? (state.active ?? state.runs[0]) : undefined;
  if (!canView || !state || !showsCard(state, run)) return null;
  return (
    <section aria-label={t('fix.title')} className="flex flex-col gap-4 rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-6 shadow-sm shadow-ink/5">
      <Header run={run} state={state} ticket={ticket} />
      {run ? <RunBody run={run} /> : <p className="text-sm text-muted">{state.reason === 'closed' ? t('fix.closedNote') : t('fix.noRuns')}</p>}
      <History runs={state.runs.filter((r) => r.id !== run?.id)} />
    </section>
  );
}
