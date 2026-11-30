import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { ArchiveClosedInput, ArchiveClosedResultDto, TicketArchiveSettingsDto, TicketArchiveSettingsInput } from '@arweqah-platform/shared';
import { ForbiddenError } from '../../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { TicketArchiveRepository } from '../../domain/contracts/ticket-archive.repository';
import { TicketRepository } from '../../domain/contracts/ticket.repository';
import { ArchiveDaysTooLowError, TicketNotClosedError } from '../../domain/errors/ticket.errors';
import type { TicketRow, TicketViewer } from '../../domain/types/ticket.types';
import { TICKET_AUDIT } from '../messages/ticket.messages';
import { TicketAccessPolicy } from '../policies/ticket-access.policy';

/**
 * Archiving closed tickets, for each person (FR-233): the mark is the person's own and touches nobody else's lists. A closed ticket also leaves
 * every list on its own after the platform's number of days (the list query applies it; nothing runs in the background), and a reopened ticket
 * loses every mark (TicketLifecycleService). A ticket the person cannot see is 404 as everywhere.
 */
@Injectable()
export class TicketArchiveService {
  constructor(
    private readonly tickets: TicketRepository,
    private readonly archives: TicketArchiveRepository,
    private readonly policy: TicketAccessPolicy,
    private readonly events: EventEmitter2,
  ) {}

  /** The platform's days, for the list queries. */
  afterDays(): Promise<number> {
    return this.archives.afterDays();
  }

  isArchived(ticketId: string, userId: string, afterDays: number): Promise<boolean> {
    return this.archives.isArchived(ticketId, userId, afterDays);
  }

  async archive(viewer: TicketViewer, id: string): Promise<void> {
    const ticket = await this.visible(viewer, id);
    if (!this.policy.withinReach(viewer, viewer.archive, ticket)) throw new ForbiddenError();
    if (ticket.status !== 'closed') throw new TicketNotClosedError();
    await this.archives.mark(id, viewer.userId, 'archive');
    this.audit(viewer.userId, TICKET_AUDIT.archived, id, { number: ticket.number });
  }

  async restore(viewer: TicketViewer, id: string): Promise<void> {
    const ticket = await this.visible(viewer, id);
    if (!this.policy.withinReach(viewer, viewer.restore, ticket)) throw new ForbiddenError();
    await this.archives.mark(id, viewer.userId, 'restore');
    this.audit(viewer.userId, TICKET_AUDIT.restored, id, { number: ticket.number });
  }

  /** Every closed ticket the tab and the filters show the person, not archived by them yet. */
  async archiveClosed(viewer: TicketViewer, input: ArchiveClosedInput): Promise<ArchiveClosedResultDto> {
    const afterDays = await this.archives.afterDays();
    const archived = await this.tickets.archiveClosed({ viewer, tab: input.tab, deskId: input.deskId, typeId: input.typeId, assigneeId: input.assigneeId, search: input.search, ids: input.ids, archive: { archived: false, afterDays }, sort: 'activity', dir: 'desc', page: 1, pageSize: 1 });
    this.audit(viewer.userId, TICKET_AUDIT.archivedClosed, 'tickets', { count: archived, tab: input.tab, selected: input.ids?.length ?? null });
    return { archived };
  }

  async settings(): Promise<TicketArchiveSettingsDto> {
    const [archiveAfterDays, minDays] = await Promise.all([this.archives.afterDays(), this.archives.longestReopenWindowDays()]);
    return { archiveAfterDays, minDays };
  }

  async updateSettings(input: TicketArchiveSettingsInput, actorId: string): Promise<TicketArchiveSettingsDto> {
    const minDays = await this.archives.longestReopenWindowDays();
    if (input.archiveAfterDays < minDays) throw new ArchiveDaysTooLowError(minDays);
    await this.archives.saveAfterDays(input.archiveAfterDays, actorId);
    this.audit(actorId, TICKET_AUDIT.archiveSettingsUpdated, 'ticket-settings', { archiveAfterDays: input.archiveAfterDays });
    return this.settings();
  }

  private async visible(viewer: TicketViewer, id: string): Promise<TicketRow> {
    const row = await this.tickets.find(id);
    this.policy.assertCanView(viewer, row);
    return row as TicketRow;
  }

  private audit(actorId: string, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'ticket', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
