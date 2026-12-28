import type { FieldValueRow } from '../types/ticket.types';
import type { Paginated, TicketGrouping } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type {
  AttachmentRow,
  MentionRow,
  FilterOptionsRows,
  NewEvent,
  NewTicket,
  ReplyEdit,
  ReplyRecord,
  TicketEventRow,
  TicketListFilters,
  TicketPatch,
  TicketRow,
  TicketViewer,
} from '../types/ticket.types';

export abstract class TicketRepository {
  abstract insert(data: NewTicket, tx: TransactionContext): Promise<string>;
  abstract appendEvent(event: NewEvent, tx: TransactionContext): Promise<string>;
  /** Pass the transaction to read a ticket that was just written in it. */
  abstract find(id: string, tx?: TransactionContext): Promise<TicketRow | null>;
  /** Applies the patch only if the revision is still `expectedRevision` (and bumps it); false when someone else changed the ticket first. */
  abstract patch(id: string, expectedRevision: number, patch: TicketPatch, tx: TransactionContext): Promise<boolean>;
  abstract list(filters: TicketListFilters): Promise<Paginated<TicketRow> & { groupBy: TicketGrouping | null }>;
  /** Archives for the viewer every closed ticket the filters show and they have not archived yet (the filters' archive part is ignored); returns how many. */
  abstract archiveClosed(filters: TicketListFilters): Promise<number>;
  abstract events(ticketId: string): Promise<TicketEventRow[]>;
  abstract insertFieldValues(ticketId: string, values: Omit<FieldValueRow, 'ticketId'>[], tx: TransactionContext): Promise<void>;
  abstract fieldValues(ticketIds: string[]): Promise<FieldValueRow[]>;
  abstract attachments(eventIds: string[]): Promise<AttachmentRow[]>;
  abstract mentions(eventIds: string[]): Promise<MentionRow[]>;
  /** A reply or the opening entry of the ticket (what a reply may answer), or null. */
  abstract answerableEvent(ticketId: string, eventId: string): Promise<{ id: string; parentEventId: string | null; actorUserId: string | null } | null>;
  /** A reply (type `reply`) of this ticket as the edit needs it, or null. */
  abstract reply(ticketId: string, eventId: string): Promise<ReplyRecord | null>;
  /** An entry of this ticket that carries a message and takes reactions (a reply, a request to close, a refusal, a closing without execution), or null. */
  abstract reactableEvent(ticketId: string, eventId: string): Promise<ReplyRecord | null>;
  /** Replaces the text of a reply, marks it edited, and sets the people it names to exactly `mentionIds`. */
  /** Writes the new text and mentions only while the reply is live; false when it was deleted meanwhile (nothing is written). */
  abstract editReply(eventId: string, edit: ReplyEdit, tx: TransactionContext): Promise<boolean>;
  /** Deletes a reply for good in all but its place: clears the text, the people it names, its files and its reactions, and marks when (FR-252). */
  abstract deleteReply(eventId: string, at: Date, tx: TransactionContext): Promise<void>;
  /** A file attached to this ticket (to authorize its download), or null. */
  abstract attachedFile(ticketId: string, fileId: string): Promise<boolean>;
  abstract filterOptions(viewer: TicketViewer): Promise<FilterOptionsRows>;
  /** Open tickets quiet for longer than their desk's stale period that were not announced for the current quiet period. */
  abstract staleCandidates(now: Date): Promise<TicketRow[]>;
  abstract markStaleNotified(ids: string[], at: Date): Promise<void>;
  /** Open personal tickets of a type whose assignee is no longer an active employee go to the new assignee; returns how many. */
  abstract reassignOrphanedPersonal(typeId: string, newAssigneeUserId: string, tx: TransactionContext): Promise<number>;
  /** Open personal tickets of a type whose assignee is inactive (counted for the manager, never listed). */
  abstract orphanedPersonalCount(deskId: string): Promise<number>;
}
