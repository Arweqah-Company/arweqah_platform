import { formatDate } from '@/shared/lib/format-date';
import { formatTicketNumber, type TicketDto } from '@arweqah-platform/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/shared/ui';
import { TicketFlags, TicketStatusBadge } from '../ticket-badges';
import { TicketFieldFacts } from './ticket-fields';
import { TicketFiles } from './ticket-files';

/** The short facts of the ticket, as «label, value» pairs. */
function useFacts(ticket: TicketDto): [string, string][] {
  const { t, i18n } = useTranslation('tickets');
  const ar = i18n.language === 'ar';
  return [
    [t('columns.desk'), ar ? ticket.deskNameAr : ticket.deskNameEn],
    [t('columns.type'), ar ? ticket.typeNameAr : ticket.typeNameEn],
    [t('details.requestedFor'), ar ? ticket.requester.nameAr : ticket.requester.nameEn],
    [t('columns.sender'), ticket.sender.name],
    [t('columns.assignee'), ticket.assignee?.name ?? (ticket.handlers.length > 0 ? ticket.handlers.map((h) => h.name).join(ar ? '\u060C ' : ', ') : '—')],
    [t('columns.neededBy'), ticket.neededBy],
    [t('details.sentOn'), formatDate(ticket.createdAt)],
  ];
}

function UrgentReason({ reason }: { reason: string }) {
  const { t } = useTranslation('tickets');
  return (
    <Alert tone="warning">
      <strong>{t('details.urgentReason')}</strong>
      <span className="block whitespace-pre-wrap break-words">{reason}</span>
    </Alert>
  );
}

/** The ticket itself: bigger and bolder than the replies below it, with its number, state, text, files and facts. */
export function TicketCard({ ticket, children }: { ticket: TicketDto; /** The ticket's buttons and cards, kept at the bottom of the card. */ children?: ReactNode }) {
  const { t } = useTranslation('tickets');
  const opening = ticket.events.find((e) => e.type === 'created');
  const facts = useFacts(ticket);
  return (
    <section aria-label={t('card.label')} className="flex h-full flex-col gap-5 rounded-[var(--radius-panel)] border-2 border-link/30 bg-white p-6 shadow-md shadow-ink/10 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span dir="ltr" className="rounded-lg bg-petrol-50 px-3 py-1 text-base font-bold text-link">{formatTicketNumber(ticket.number)}</span>
        <TicketStatusBadge status={ticket.status} closeReason={ticket.closeReason} />
        <TicketFlags ticket={ticket} />
      </div>
      {ticket.details && <p className="whitespace-pre-wrap break-words text-base leading-8 text-fg">{ticket.details}</p>}
      {ticket.urgentReason && <UrgentReason reason={ticket.urgentReason} />}
      {opening && <TicketFiles ticketId={ticket.id} event={opening} />}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-neutral-200 pt-5 sm:grid-cols-3 lg:grid-cols-2">
        {facts.map(([label, value]) => <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="text-base font-bold">{value}</dd></div>)}
        <TicketFieldFacts ticket={ticket} />
      </dl>
      {children && <div className="mt-auto flex flex-col gap-4 border-t border-neutral-200 pt-5">{children}</div>}
    </section>
  );
}
