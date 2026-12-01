import type { TicketListItemDto } from '@arweqah-platform/shared';
import { Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { usePermissions } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, Dialog, RowAction } from '@/shared/ui';
import { useProblemFixState } from './api';
import { PROBLEM_FIX_KEYS } from './keys';
import { ProblemFixStartDialog } from './problem-fix-start-dialog';

/** The dialog behind the icon: asks for the run's mode only now (one call, when someone opens it), shows a loading state meanwhile, then the same confirmation as the ticket's page. */
function RowFixDialog({ ticket, onClose }: { ticket: TicketListItemDto; onClose: () => void }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const state = useProblemFixState(ticket.id, true);
  const { data } = state;
  // The refetch that follows this dialog's own start shows the new run as «not available»: that is not a reason to refuse or close.
  const [starting, setStarting] = useState(false);
  const gone = !starting && data !== undefined && !data.available;
  useEffect(() => {
    if (!gone) return;
    toast.error(t('fix.row.unavailable'));
    onClose();
  }, [gone, onClose, t]);
  if (data && (data.available || starting)) return <ProblemFixStartDialog ticket={ticket} mode={data.mode} onClose={onClose} onStarting={setStarting} />;
  if (data) return null;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={t('fix.start.button')} description={ticket.title}>
      {state.isError ? (
        <Alert>
          {errorMessage(tc, state.error)}
          <Button variant="secondary" size="sm" className="ms-3" onClick={() => void state.refetch()}>{tc('actions.retry')}</Button>
        </Alert>
      ) : (
        <p role="status" className="text-sm text-muted">{t('fix.row.loading')}</p>
      )}
    </Dialog>
  );
}

/** «Solve with Claude» as an icon on the ticket's row: shown only when the API marks the row `canFix` (the key, the fix on, an open report, no run active) and the person holds the key. */
export function TicketRowFix({ ticket }: { ticket: TicketListItemDto }) {
  const { t } = useTranslation('tickets');
  const { can } = usePermissions();
  const [open, setOpen] = useState(false);
  // The run's mode is read with the card's view key, so the icon needs both keys.
  if (!ticket.canFix || !can(PROBLEM_FIX_KEYS.start) || !can(PROBLEM_FIX_KEYS.view)) return null;
  return (
    <>
      <RowAction label={t('fix.start.button')} icon={Sparkles} onClick={() => setOpen(true)} />
      {open && <RowFixDialog ticket={ticket} onClose={() => setOpen(false)} />}
    </>
  );
}
