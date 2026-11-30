import { formatTicketNumber, type ProblemFixMode, type TicketDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, Dialog } from '@/shared/ui';
import { useStartProblemFix } from './api';

/** The confirmation before a run: which ticket, how far the run may go (in plain words) and one clear «Start». Pressing it is the order for this fix. */
export function ProblemFixStartDialog({ ticket, mode, onClose }: { ticket: Pick<TicketDto, 'id' | 'number' | 'title'>; mode: ProblemFixMode; onClose: () => void }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const start = useStartProblemFix(ticket.id);
  const submit = async () => {
    try {
      await start.mutateAsync();
      toast.success(t('fix.started'));
      onClose();
    } catch {
      /* shown in the dialog */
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
        <p className="text-sm text-muted">{t('fix.start.after')}</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
          <Button disabled={start.isPending} onClick={() => void submit()}>{t('fix.start.confirm')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
