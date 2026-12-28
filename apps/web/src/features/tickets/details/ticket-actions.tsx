import { CorePermission, formatTicketNumber, type TicketDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { usePermissions } from '@/core/permissions/can';
import { useLinkedTasks } from '@/features/tasks';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, DeleteRecordButton, Dialog, FormField, StarPicker, Textarea } from '@/shared/ui';
import { useDeleteTicket, useTicketAction, type TicketAction } from '../api';
import { ACTION_KEY } from '../board/ticket-moves';
import { ChooseHandlerDialog } from './choose-handler-dialog';
import { ReassignDialog } from './reassign-dialog';

const DANGER: TicketAction[] = ['close-without-execution'];
const ENDS_WORK: TicketAction[] = ['request-close', 'close-without-execution'];

/** Closing with tasks still open is allowed, but said (FR-298). Who may not see the tasks gets no answer and no warning. */
function OpenTasksWarning({ ticketId }: { ticketId: string }) {
  const { t } = useTranslation('tickets');
  const open = useLinkedTasks(`/tickets/${ticketId}`).data?.openCount ?? 0;
  return open > 0 ? <Alert tone="warning">{t('tasksTab.openWarning', { count: open })}</Alert> : null;
}

/** Asks for an optional message, then performs the action. The words come from the action's own texts (the ticket page's buttons and the board's moves use it). */
export function ActionDialog({ ticketId, action, onClose }: { ticketId: string; action: TicketAction; onClose: () => void }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const run = useTicketAction(ticketId);
  const [message, setMessage] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const { can } = usePermissions();
  const rates = action === 'confirm-close' && can(CorePermission.TicketsRate);
  const submit = async (stars: number | null) => {
    try {
      await run.mutateAsync({ action, message, rating: stars ?? undefined });
      toast.success(t(`actions.${action}.done`));
      onClose();
    } catch {
      /* shown in the dialog */
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={t(`actions.${action}.title`)} description={t(`actions.${action}.description`)}>
      <div className="flex flex-col gap-4">
        {run.isError && <Alert>{errorMessage(tc, run.error)}</Alert>}
        {ENDS_WORK.includes(action) && <OpenTasksWarning ticketId={ticketId} />}
        {rates && <StarPicker label={t('rating.label')} value={rating} onChange={setRating} disabled={run.isPending} />}
        {rates && <p className="-mt-2 text-xs text-muted">{t('rating.hint')}</p>}
        <FormField label={t('actions.message')}>{(p) => <Textarea {...p} rows={3} maxLength={5000} value={message} onChange={(e) => setMessage(e.target.value)} />}</FormField>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
          {rates && <Button variant="secondary" disabled={run.isPending} onClick={() => void submit(null)}>{t('rating.skip')}</Button>}
          <Button variant={DANGER.includes(action) ? 'danger' : 'primary'} disabled={run.isPending || (rates && rating === null)} onClick={() => void submit(rating)}>{t(`actions.${action}.confirm`)}</Button>
        </div>
      </div>
    </Dialog>
  );
}

/** «Delete»: hides the ticket from everyone after a confirmation, then leaves its page. */
function DeleteTicket({ ticket }: { ticket: TicketDto }) {
  const { t } = useTranslation('tickets');
  const remove = useDeleteTicket(ticket.id);
  const navigate = useNavigate();
  return <DeleteRecordButton label={t('actions.delete.button')} title={t('actions.delete.title', { number: formatTicketNumber(ticket.number) })} description={t('actions.delete.description')} done={t('actions.delete.done')} onDelete={() => remove.mutateAsync()} onDone={() => void navigate('/tickets')} />;
}

/** Reassign and delete: the API allows them for the ticket and the person holds their keys. */
const unitExtras = (a: TicketDto['abilities'], can: (key: string) => boolean) => ({ reassign: a.reassign && can(CorePermission.TicketsReassign), blocked: can(CorePermission.TicketsReassign) ? a.reassignBlocked : undefined, chooseHandler: a.chooseHandler && can(CorePermission.TicketsChooseHandler), delete: a.delete && can(CorePermission.TicketsDelete) });

type UnitExtras = ReturnType<typeof unitExtras>;

/** The unit's own buttons: pick the handler, reassign, delete, each with its dialog. */
function UnitButtons({ ticket, extras }: { ticket: TicketDto; extras: UnitExtras }) {
  const { t } = useTranslation('tickets');
  const [dialog, setDialog] = useState<'choose' | 'reassign' | null>(null);
  const close = () => setDialog(null);
  return (
    <>
      {extras.chooseHandler && <Button variant="primary" onClick={() => setDialog('choose')}>{t('actions.chooseHandler.button')}</Button>}
      {(extras.reassign || extras.blocked) && <Button variant="secondary" disabled={!!extras.blocked} aria-describedby={extras.blocked ? 'reassign-blocked' : undefined} onClick={() => setDialog('reassign')}>{t('actions.reassign.button')}</Button>}
      {extras.blocked && <span id="reassign-blocked" className="text-xs text-muted">{t(`actions.reassign.blocked.${extras.blocked}`)}</span>}
      {extras.delete && <DeleteTicket ticket={ticket} />}
      {dialog === 'choose' && <ChooseHandlerDialog ticketId={ticket.id} handlers={ticket.handlers} onClose={close} />}
      {dialog === 'reassign' && <ReassignDialog ticketId={ticket.id} onClose={close} />}
    </>
  );
}

/** The buttons this person may use now (the server decides which). */
export function TicketActions({ ticket }: { ticket: TicketDto }) {
  const { t } = useTranslation('tickets');
  const [asking, setAsking] = useState<TicketAction | null>(null);
  const { can } = usePermissions();
  const a = ticket.abilities;
  const buttons: { action: TicketAction; allowed: boolean; variant: 'primary' | 'secondary' | 'danger' }[] = [
    { action: 'request-close', allowed: a.requestClose, variant: 'primary' },
    { action: 'confirm-close', allowed: a.confirmClose, variant: 'primary' },
    { action: 'decline-close', allowed: a.declineClose, variant: 'secondary' },
    { action: 'reopen', allowed: a.reopen, variant: 'secondary' },
    { action: 'close-without-execution', allowed: a.closeWithoutExecution, variant: 'danger' },
  ];
  const shown = buttons.filter((b) => b.allowed && can(ACTION_KEY[b.action]));
  const extras = unitExtras(a, can);
  if (shown.length === 0 && !Object.values(extras).some(Boolean)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {shown.map((b) => <Button key={b.action} variant={b.variant} onClick={() => setAsking(b.action)}>{t(`actions.${b.action}.button`)}</Button>)}
      <UnitButtons ticket={ticket} extras={extras} />
      {a.reopen && ticket.reopenDaysLeft !== null && <span className="text-xs text-muted">{t('actions.reopenLeft', { count: ticket.reopenDaysLeft })}</span>}
      {asking && <ActionDialog ticketId={ticket.id} action={asking} onClose={() => setAsking(null)} />}
    </div>
  );
}
