import { formatTicketNumber, type ProblemFixMode, type TicketDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { usePermissions } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, Dialog } from '@/shared/ui';
import { useStartProblemFix } from './api';
import { PROBLEM_FIX_KEYS } from './keys';

/**
 * The confirmation before a run: which ticket, how far the run may go (in plain words) and one clear «Start». Pressing it is the order for this fix.
 * A run that merges into live (`dev_and_live`) needs `tickets.fix_live` (the owner alone): without it the dialog says so and keeps «Start» off.
 * `onStarting` tells the page behind it that this dialog's own start is under way (the refetch that follows reports the new run, which is not a reason to close).
 */
export function ProblemFixStartDialog({ ticket, mode, onClose, onStarting }: { ticket: Pick<TicketDto, 'id' | 'number' | 'title'>; mode: ProblemFixMode; onClose: () => void; onStarting?: (starting: boolean) => void }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const start = useStartProblemFix(ticket.id);
  const { can } = usePermissions();
  const liveLocked = mode === 'dev_and_live' && !can(PROBLEM_FIX_KEYS.live);
  const submit = async () => {
    onStarting?.(true);
    try {
      await start.mutateAsync();
      toast.success(t('fix.started'));
      onClose();
    } catch {
      onStarting?.(false); // the error is shown in the dialog
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={t('fix.start.title', { number: formatTicketNumber(ticket.number) })} description={ticket.title}>
      <div className="flex flex-col gap-4">
        {start.isError && <Alert>{errorMessage(tc, start.error)}</Alert>}
        <p className="text-sm">{t('fix.start.intro')}</p>
        <Alert tone={mode === 'dev_and_live' ? 'warning' : 'info'}>
          <span className="block font-bold">{t(`fix.mode.${mode}.name`)}</span>
          <span className="block">{t(`fix.mode.${mode}.what`)}</span>
        </Alert>
        {liveLocked && <Alert tone="warning">{t('fix.start.liveOnly')}</Alert>}
        <p className="text-sm text-muted">{t('fix.start.after')}</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
          <Button disabled={start.isPending || liveLocked} onClick={() => void submit()}>{t('fix.start.confirm')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
