import type { TransactionContext } from '../../../../common/domain/transaction-context';

/** Port to the people's own archive marks on closed tickets and to the platform number of days (FR-233). */
export abstract class TicketArchiveRepository {
  /** After how many days a closed ticket leaves the lists (the one row of `ticket_settings`). */
  abstract afterDays(): Promise<number>;
  abstract saveAfterDays(days: number, updatedBy: string): Promise<void>;
  /** The longest reopen window of any department (a ticket is never hidden while it can still be reopened). */
  abstract longestReopenWindowDays(): Promise<number>;
  /** The person archives the ticket, or takes it back (the days start again from the restore). */
  abstract mark(ticketId: string, userId: string, kind: 'archive' | 'restore'): Promise<void>;
  /** Drops every mark on a ticket: a reopened ticket is back in everyone's lists. */
  abstract clearFor(ticketId: string, tx: TransactionContext): Promise<void>;
  /** The ticket is in this person's archive now. */
  abstract isArchived(ticketId: string, userId: string, afterDays: number): Promise<boolean>;
}
