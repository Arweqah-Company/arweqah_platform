import type { TicketListItemDto } from '@arweqah-platform/shared';
import { Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { usePermissions } from '@/core/permissions/can';
import { RowAction } from '@/shared/ui';
import { useProblemFixState } from './api';
import { PROBLEM_FIX_KEYS } from './keys';
import { ProblemFixStartDialog } from './problem-fix-start-dialog';

/** The dialog behind the icon: asks for the run's mode only now (one call, when someone opens it), then shows the same confirmation as the ticket's page. */
function RowFixDialog({ ticket, onClose }: { ticket: TicketListItemDto; onClose: () => void }) {
  const { t } = useTranslation('tickets');
  const { data, isError } = useProblemFixState(ticket.id, true);
  const gone = isError || (data !== undefined && !data.available);
  useEffect(() => {
    if (!gone) return;
    toast.error(t('fix.row.unavailable'));
    onClose();
  }, [gone, onClose, t]);
  return data?.available ? <ProblemFixStartDialog ticket={ticket} mode={data.mode} onClose={onClose} /> : null;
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
