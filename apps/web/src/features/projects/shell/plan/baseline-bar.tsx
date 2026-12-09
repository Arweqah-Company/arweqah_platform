import type { BaselineActionInput, BaselineState } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Badge, Button, Dialog, DialogFooter, FormField, Textarea } from '@/shared/ui';
import { useBaselineAction } from '../../api';

/** What each state of the baseline cycle allows next. */
export const NEXT_ACTIONS: Record<BaselineState, BaselineActionInput['action'][]> = { none: ['set'], proposed: ['set', 'submit'], submitted: ['approve', 'reopen'], approved: ['reopen'], open: ['set'] };

/** The baseline cycle in the plan's «Data and baseline» tab: the state, and the step that follows (set, send for approval, approve, open again with a reason). */
export function BaselineActions({ projectId, state, canSave, bare }: { projectId: string; state: BaselineState; canSave: boolean; bare?: boolean }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const act = useBaselineAction(projectId);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const guard = useSubmitGuard({ reason: reason.trim().length < 3 ? tc('validation.minLength', { min: 3 }) : undefined });
  const run = async (input: BaselineActionInput) => {
    try {
      await act.mutateAsync(input);
      toast.success(t(`plan.baseline.done.${input.action}`));
      setAsking(false);
      setReason('');
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const next = canSave ? NEXT_ACTIONS[state] : [];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!bare && <Badge tone={state === 'approved' ? 'success' : state === 'submitted' ? 'warning' : 'neutral'}>{t(`plan.baseline.state.${state}`)}</Badge>}
      {next.map((a) => (
        <Button key={a} size="sm" variant={a === 'reopen' ? 'secondary' : 'primary'} title={t(`plan.baseline.${a}Tip`)} disabled={act.isPending} onClick={() => (a === 'reopen' ? setAsking(true) : run({ action: a }))}>{t(`plan.baseline.${a}`)}</Button>
      ))}
      <Dialog open={asking} onOpenChange={(o) => !o && setAsking(false)} title={t('plan.baseline.reasonTitle')}>
        <FormField label={`${t('plan.baseline.reason')} *`} error={guard.error('reason')} hint={t('plan.baseline.reasonHint')}>
          {(field) => <Textarea {...field} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />}
        </FormField>
        <DialogFooter>
          <Button disabled={act.isPending} onClick={guard.run(() => run({ action: 'reopen', reason: reason.trim() }))}>{t('plan.baseline.reopenConfirm')}</Button>
          <Button variant="secondary" onClick={() => setAsking(false)}>{tc('actions.cancel')}</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
