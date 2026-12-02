import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Clock } from '../../../../common/application/clock';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { TicketRepository } from '../../domain/contracts/ticket.repository';
import { TicketReplyDeleteNotAllowedError, TicketReplyNotFoundError, TicketStateInvalidError } from '../../domain/errors/ticket.errors';
import { abilitiesFor, reopenDaysLeft } from '../../domain/rules/ticket-lifecycle.rules';
import type { TicketRow, TicketViewer } from '../../domain/types/ticket.types';
import { TICKET_AUDIT } from '../messages/ticket.messages';
import { TicketAccessPolicy } from '../policies/ticket-access.policy';

/**
 * An author deletes their own reply (FR-252), while the ticket still takes replies. The reply keeps its place (the answers under it stay), its text, files,
 * the people it named and its reactions go. A reply of somebody else is refused; one out of the person's sight or already deleted is a 404.
 */
@Injectable()
export class TicketReplyDeleteService {
  constructor(
    private readonly tickets: TicketRepository,
    private readonly access: TicketAccessPolicy,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
    private readonly events: EventEmitter2,
  ) {}

  async delete(viewer: TicketViewer, ticketId: string, eventId: string): Promise<void> {
    const row = await this.tickets.find(ticketId);
    const relations = this.access.assertCanView(viewer, row);
    const ticket = row as TicketRow;
    const now = this.clock.now();
    const reply = await this.tickets.reply(ticketId, eventId);
    if (!reply) throw new TicketReplyNotFoundError();
    if (reply.actorUserId !== viewer.userId) throw new TicketReplyDeleteNotAllowedError();
    if (!abilitiesFor(relations, ticket.status, reopenDaysLeft(ticket.status, ticket.closedAt, ticket.deskReopenWindowDays, now)).reply) throw new TicketStateInvalidError('delete_reply', ticket.status);
    await this.tx.run((tx) => this.tickets.deleteReply(eventId, now, tx));
    const event: AuditEvent = { actorId: viewer.userId, action: TICKET_AUDIT.replyDeleted, entityType: 'ticket', entityId: ticketId, changes: { eventId } };
    this.events.emit(AUDIT_EVENT, event);
  }
}
