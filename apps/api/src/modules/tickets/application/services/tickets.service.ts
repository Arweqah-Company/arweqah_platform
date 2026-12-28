import { fieldValuesOf } from '../../domain/rules/ticket-fields.rules';
import { TicketRequesterInvalidError } from '../../domain/errors/ticket.errors';
import type { NewTicket } from '../../domain/types/ticket.types';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { riyadhToday, type CreateTicketInput, type Paginated, type TicketDto, type TicketFilterOptionsDto, type PersonRefDto, type TicketRatingDto, type TicketRelation, type TicketReplyInput, type TicketsPageDto, type TicketsQuery } from '@arweqah-platform/shared';
import { Clock } from '../../../../common/application/clock';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { ForbiddenError } from '../../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { FilesService } from '../../../../core/files/application/files.service';
import { ReactionsService } from '../../../../core/reactions/application/services/reactions.service';
import { OrgDirectoryService } from '../../../org/application/services/org-directory.service';
import { TicketDeskRepository } from '../../domain/contracts/ticket-desk.repository';
import { TicketDirectory } from '../../domain/contracts/ticket-directory.port';
import { TicketRepository } from '../../domain/contracts/ticket.repository';
import {
  DeskNoManagerError,
  DeskNotFoundError,
  DeskNotStartedError,
  DeskPausedError,
  DeskStoppedError,
  DueDateTooEarlyError,
  NotADepartmentError,
  PersonalNotAcceptedError,
  TicketCommentNotAllowedError,
  TicketNotFoundError,
  TicketRevisionConflictError,
  TicketStateInvalidError,
  TypeInactiveError,
  TypeNoHandlerError,
} from '../../domain/errors/ticket.errors';
import { deskUnavailableReason } from '../../domain/rules/ticket-flags.rules';
import { abilitiesFor, nextState, reopenDaysLeft } from '../../domain/rules/ticket-lifecycle.rules';
import { earliestNeededBy, resolveNeededBy } from '../../domain/rules/working-days.rules';
import type { DeskRecord, DepartmentFacts, TicketRow, TicketViewer, TypeRecord } from '../../domain/types/ticket.types';
import { TICKET_AUDIT } from '../messages/ticket.messages';
import { TicketAccessPolicy } from '../policies/ticket-access.policy';
import { TicketRatingRepository } from '../../domain/contracts/ticket-rating.repository';
import { TicketReplyPolicy } from '../policies/ticket-reply.policy';
import { TicketTransformer, type DeskNames } from '../transformers/ticket.transformer';
import { TicketArchiveService } from './ticket-archive.service';
import { ProblemFixService } from './problem-fix.service';
import { TicketLifecycleService } from './ticket-lifecycle.service';
import { TicketNotifier } from './ticket-notifier.service';
import { TicketReplyNotices } from './ticket-reply-notices.service';

const REASON_ERRORS = { stopped: DeskStoppedError, paused: DeskPausedError, not_started: DeskNotStartedError, no_manager: DeskNoManagerError } as const;

/** Sending, finding, reading and answering tickets. Closing and reopening are in TicketLifecycleService. */
@Injectable()
export class TicketsService {
  constructor(
    private readonly tickets: TicketRepository,
    private readonly desks: TicketDeskRepository,
    private readonly directory: TicketDirectory,
    private readonly org: OrgDirectoryService,
    private readonly files: FilesService,
    private readonly policy: TicketAccessPolicy,
    private readonly transformer: TicketTransformer,
    private readonly notifier: TicketNotifier,
    private readonly replyPolicy: TicketReplyPolicy,
    private readonly replyNotices: TicketReplyNotices,
    private readonly lifecycle: TicketLifecycleService,
    private readonly archive: TicketArchiveService,
    private readonly ratings: TicketRatingRepository,
    private readonly reactions: ReactionsService,
    private readonly fixes: ProblemFixService,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
    private readonly events: EventEmitter2,
  ) {}

  async create(viewer: TicketViewer, input: CreateTicketInput, options: { requireFields?: boolean } = {}): Promise<TicketDto> {
    const userId = viewer.userId;
    const { type, desk, department } = await this.target(input.typeId);
    const today = riyadhToday(this.clock.now());
    this.assertReceiving(desk, department, today);
    const assigneeUserId = await this.assignee(type, desk);
    const neededBy = resolveNeededBy({ chosen: input.neededBy, today, typeDueDays: type.dueDays, deskDueDays: desk.defaultDueDays, minLeadDays: desk.minLeadDays });
    if (neededBy === null) throw new DueDateTooEarlyError(earliestNeededBy(today, desk.minLeadDays));
    const requester = await this.requesterOf(userId, type, input);
    const filled = fieldValuesOf(type.fields, input.fieldValues, options.requireFields !== false);
    const fieldFiles = filled.flatMap(({ field, value }) => (field.kind === 'file' ? (value.v as string[]).map((fileId) => ({ fieldId: field.id, fileId })) : []));
    await this.assertFiles(userId, [...input.fileIds, ...fieldFiles.map((f) => f.fileId)]);
    const id = await this.tx.run(async (tx) => {
      const urgentReason = input.priority === 1 ? (input.urgentReason ?? null) : null;
      const ticketId = await this.tickets.insert({ senderUserId: userId, deskId: desk.orgNodeId, typeId: type.id, title: input.title, details: input.details, priority: input.priority, neededBy, assigneeUserId, isPersonal: type.isPersonal, urgentReason, ...requester }, tx);
      await this.tickets.insertFieldValues(ticketId, filled.map(({ field, value }) => ({ fieldId: field.id, labelAr: field.labelAr, labelEn: field.labelEn, kind: field.kind, value })), tx);
      await this.tickets.appendEvent({ ticketId, type: 'created', actorUserId: userId, body: input.details || null, fileIds: input.fileIds, fieldFiles }, tx);
      const row = (await this.tickets.find(ticketId, tx)) as TicketRow;
      await this.notifier.send({ kind: 'created', ticket: row, recipients: this.policy.unitRecipients(row), email: true, actorUserId: userId, tx });
      return ticketId;
    });
    this.audit(userId, TICKET_AUDIT.created, id, { deskId: desk.orgNodeId, typeId: type.id, priority: input.priority, isPersonal: type.isPersonal });
    return this.get(viewer, id);
  }

  async list(viewer: TicketViewer, query: TicketsQuery): Promise<TicketsPageDto> {
    if (query.withDetails && !viewer.canExport) throw new ForbiddenError(); // the text of many tickets at once is the export's: its key opens it
    const archived = query.archived === true;
    if (archived && !viewer.canArchiveView) throw new ForbiddenError(); // the archive is opened by its own key
    const afterDays = await this.archive.afterDays();
    const page = await this.tickets.list({ viewer, tab: query.tab, deskId: query.deskId, typeId: query.typeId, assigneeId: query.assigneeId, status: query.status, fields: query.field?.split(',').slice(0, 5), assignedToMe: query.assignedToMe, search: query.search, archive: { archived, afterDays }, groupBy: query.groupBy, sort: query.sort, dir: query.dir, page: query.page, pageSize: query.pageSize });
    const names = await this.deskNames(page.items.map((r) => r.deskId));
    const now = this.clock.now();
    const fixable = viewer.canFix && !archived ? await this.fixes.fixableAmong(page.items) : null;
    const filled = query.withDetails ? await this.tickets.fieldValues(page.items.map((r) => r.id)) : [];
    const result: Paginated<ReturnType<TicketTransformer['toListItem']>> = { ...page, items: page.items.map((r) => ({ ...this.transformer.toListItem(r, names.get(r.deskId), now, query.withDetails), ...(query.withDetails && { fieldsText: this.transformer.fieldsText(filled.filter((v) => v.ticketId === r.id)) }), canDelete: this.policy.mayDelete(viewer, r), canArchive: this.canArchive(viewer, r, archived), ...(fixable && { canFix: fixable.has(r.id) }) })) };
    return { ...result, groupBy: page.groupBy };
  }

  /** The ticket, or null when this person cannot see it (any more). */
  async getIfVisible(viewer: TicketViewer, id: string): Promise<TicketDto | null> {
    try {
      return await this.get(viewer, id);
    } catch (error) {
      if (error instanceof TicketNotFoundError) return null;
      throw error;
    }
  }

  async get(viewer: TicketViewer, id: string): Promise<TicketDto> {
    const row = await this.tickets.find(id);
    const relations = this.policy.assertCanView(viewer, row);
    const found = row as TicketRow;
    const events = await this.tickets.events(id);
    const ids = events.map((e) => e.id);
    const [fieldValues, attachments, mentions, names, reactions] = await Promise.all([this.tickets.fieldValues([id]), this.tickets.attachments(ids), this.tickets.mentions(ids), this.deskNames([found.deskId]), this.reactions.summaries('ticket_event', ids, viewer.userId)]);
    const handlers = await this.unclaimedHandlers(found);
    const archived = await this.archive.isArchived(id, viewer.userId, await this.archive.afterDays());
    return this.transformer.toDetail({ archived, canArchive: this.canArchive(viewer, found, archived), row: found, fieldValues, desk: names.get(found.deskId), relations, events, attachments, mentions, rating: await this.ratingFor(viewer, relations, found), conversation: { userId: viewer.userId, canEditReply: viewer.canEditReply, canDeleteReply: viewer.canDeleteReply, reactions }, handlers, now: this.clock.now(), canReassign: this.policy.reassignReach(viewer, found) !== null, reassignBlocked: this.policy.reassignBlocked(viewer, found), canDelete: this.policy.mayDelete(viewer, found), canChooseHandler: this.policy.mayChooseHandler(viewer, found), viewTasks: this.policy.mayViewTasks(viewer, found), createTask: this.policy.mayCreateTask(viewer, found) });
  }

  /** The sender's stars of a closed ticket, for the sender and the unit side when they hold the key to see them (FR-251). */
  private async ratingFor(viewer: TicketViewer, relations: TicketRelation[], row: TicketRow): Promise<TicketRatingDto | null> {
    if (!viewer.canViewRating || row.status !== 'closed' || !relations.some((r) => r === 'sender' || r === 'assignee' || r === 'manager' || r === 'desk')) return null;
    const found = await this.ratings.summary(row.id);
    if (!found) return null;
    return { stars: found.stars, ratedUser: found.ratedUserId ? { id: found.ratedUserId, name: found.ratedUserName ?? '' } : null, average: found.average, count: found.count };
  }

  /** In the archive the key to restore decides, outside it the key to archive (and only a closed ticket takes it). */
  private canArchive(viewer: TicketViewer, row: TicketRow, archived: boolean): boolean {
    return archived ? this.policy.withinReach(viewer, viewer.restore, row) : row.status === 'closed' && this.policy.withinReach(viewer, viewer.archive, row);
  }

  /** Nobody has taken the ticket yet: the people the type names (they all see it, the first to answer takes it). */
  private async unclaimedHandlers(row: TicketRow): Promise<{ id: string; name: string }[]> {
    if (row.assigneeUserId || row.isPersonal || row.typeHandlerUserIds.length === 0) return [];
    const people = await this.directory.people(row.typeHandlerUserIds);
    return row.typeHandlerUserIds.flatMap((id) => people.get(id) ?? []).map((p) => ({ id: p.id, name: p.name }));
  }

  async reply(viewer: TicketViewer, id: string, input: TicketReplyInput): Promise<TicketDto> {
    const userId = viewer.userId;
    const row = await this.tickets.find(id);
    const relations = this.policy.assertCanView(viewer, row);
    const found = row as TicketRow;
    const now = this.clock.now();
    if (!abilitiesFor(relations, found.status, reopenDaysLeft(found.status, found.closedAt, found.deskReopenWindowDays, now)).reply) throw new TicketStateInvalidError('reply', found.status);
    await this.assertFiles(userId, input.fileIds);
    const resolved = await this.replyPolicy.resolve(viewer, found, input);
    // Whoever sent the ticket answers as its sender, even when they also sit on the unit's side (the manager of the desk that got it).
    const asSender = relations.includes('sender');
    const fromUnit = !asSender && (relations.includes('assignee') || relations.includes('manager') || relations.includes('desk'));
    const senderAnswersClosing = asSender && found.status === 'close_requested';
    const confirming = this.confirmsClosing(viewer, input, senderAnswersClosing, found);
    const audience = this.replyAudience(found, relations, fromUnit);
    let confirmed: (() => void) | null = null;
    await this.tx.run(async (tx) => {
      const claims = found.assigneeUserId === null && found.typeHandlerUserIds.includes(userId);
      const own = { ...(claims ? { assigneeUserId: userId } : {}), ...(fromUnit && !found.firstResponseAt ? { firstResponseAt: now } : {}) };
      const patch = { lastActivityAt: now, ...own, ...(senderAnswersClosing && !confirming ? { ...nextState('sender_reply', found.status), closeRequestedAt: null } : {}) };
      // With the confirmation the closing writes the state itself (one change, one revision check), after the reply is in the history.
      if (!confirming) await this.patchOrFail(found, patch, tx);
      await this.tickets.appendEvent({ ticketId: id, type: 'reply', actorUserId: userId, body: input.body || null, fileIds: input.fileIds, ...resolved }, tx);
      if (confirming) confirmed = await this.lifecycle.confirmWithin(found, { actorUserId: userId, rating: input.rating }, tx, own);
      await this.replyNotices.send({ ...resolved, ticket: found, actorUserId: userId, audience }, tx);
    });
    this.audit(userId, TICKET_AUDIT.replied, id, { files: input.fileIds.length, mentions: resolved.mentionIds.length, answer: resolved.parentEventId !== null });
    (confirmed as (() => void) | null)?.();
    return this.get(viewer, id);
  }

  /** «Send the reply and confirm the closing»: the sender of a ticket waiting for their confirmation (even when they also sit on the unit's side), and only with the key to confirm. */
  private confirmsClosing(viewer: TicketViewer, input: TicketReplyInput, senderAnswersClosing: boolean, ticket: TicketRow): boolean {
    if (!input.confirmClose) {
      this.lifecycle.assertMayRate(viewer, false, input.rating, ticket.status);
      return false;
    }
    if (!senderAnswersClosing) throw new TicketStateInvalidError('confirm_close', ticket.status);
    if (!viewer.canConfirmClose) throw new ForbiddenError();
    this.lifecycle.assertMayRate(viewer, true, input.rating, ticket.status);
    return true;
  }

  /** Who gets the plain "new reply" notice: the sender for the unit's reply, the unit for the sender's, and both for somebody who was only mentioned. */
  private replyAudience(ticket: TicketRow, relations: TicketRelation[], fromUnit: boolean): string[] {
    if (fromUnit) return [ticket.senderUserId];
    const unit = this.policy.unitRecipients(ticket);
    return relations.includes('sender') ? unit : [ticket.senderUserId, ...unit];
  }

  /** The @ list for the reply box: active employees of the ticket's company, for somebody who may mention. */
  async mentionables(viewer: TicketViewer, id: string, search?: string): Promise<PersonRefDto[]> {
    const row = await this.tickets.find(id);
    this.policy.assertCanView(viewer, row);
    if (!viewer.canMention) throw new TicketCommentNotAllowedError('mention people');
    return (await this.directory.mentionables((row as TicketRow).deskCompanyId, search)).map((p) => ({ id: p.id, name: p.name }));
  }

  async options(viewer: TicketViewer): Promise<TicketFilterOptionsDto> {
    const rows = await this.tickets.filterOptions(viewer);
    const names = await this.deskNames(rows.desks);
    return { desks: rows.desks.map((id) => ({ id, nameAr: names.get(id)?.nameAr ?? '', nameEn: names.get(id)?.nameEn ?? '' })), types: rows.types, assignees: rows.assignees, hasInbox: rows.hasInbox, hasTeam: rows.hasTeam, assignedToMe: rows.assignedToMe };
  }

  /** The stream of an attachment, for someone who may see the ticket it belongs to. */
  async openAttachment(viewer: TicketViewer, ticketId: string, fileId: string) {
    const file = await this.attachment(viewer, ticketId, fileId);
    return { file, opened: await this.files.open(file) };
  }

  /** The same attachment for the preview window (images and PDF only). */
  async previewAttachment(viewer: TicketViewer, ticketId: string, fileId: string) {
    const file = await this.attachment(viewer, ticketId, fileId);
    return { file, stream: await this.files.preview(file) };
  }

  private async attachment(viewer: TicketViewer, ticketId: string, fileId: string) {
    this.policy.assertCanView(viewer, await this.tickets.find(ticketId));
    if (!(await this.tickets.attachedFile(ticketId, fileId))) throw new TicketNotFoundError();
    return this.files.getGranted(fileId);
  }

  // -------------------------------------------------------------------- helpers

  private async target(typeId: string): Promise<{ type: TypeRecord; desk: DeskRecord; department: DepartmentFacts }> {
    const type = await this.desks.type(typeId);
    if (!type) throw new TicketNotFoundError();
    if (!type.isActive) throw new TypeInactiveError();
    const desk = await this.desks.find(type.deskId);
    const department = (await this.directory.departments([type.deskId]))[0];
    if (!desk) throw new DeskNotFoundError();
    if (!department) throw new NotADepartmentError();
    return { type, desk, department };
  }

  private assertReceiving(desk: DeskRecord, department: DepartmentFacts, today: string): void {
    const reason = deskUnavailableReason({ receptionStatus: desk.receptionStatus, startDate: department.startDate, hasManager: !!department.managerUserId }, today);
    if (reason) throw new REASON_ERRORS[reason]();
  }

  /**
   * The type's only handler when it has one (still active in the unit): the ticket is theirs from the start. With several handlers nobody is
   * assigned: they all see it, and the first to reply takes it. A personal type must have one handler, and the desk must accept personal requests.
   */
  private async assignee(type: TypeRecord, desk: DeskRecord): Promise<string | null> {
    const active = await this.directory.membersOf(desk.orgNodeId, type.handlers.map((h) => h.id));
    if (type.isPersonal && !desk.acceptsPersonal) throw new PersonalNotAcceptedError();
    if (type.isPersonal && active.length === 0) throw new TypeNoHandlerError();
    return active.length === 1 ? (active[0] as string) : null;
  }

  /** Files must be the poster's own uploads. */
  /** Whose name the ticket is raised in: one the type allows, and a unit or project of the sender's own (FR-296). */
  private async requesterOf(userId: string, type: TypeRecord, input: CreateTicketInput): Promise<Pick<NewTicket, 'requesterKind' | 'requesterUnitId' | 'requesterProjectId'>> {
    const kind = input.requesterKind ?? (type.requesterKinds.length === 1 ? type.requesterKinds[0] : undefined);
    if (!kind || !type.requesterKinds.includes(kind)) throw new TicketRequesterInvalidError();
    if (kind === 'person') return { requesterKind: kind, requesterUnitId: null, requesterProjectId: null };
    const id = await this.ownRequester(userId, kind, kind === 'unit' ? input.requesterUnitId : input.requesterProjectId);
    return { requesterKind: kind, requesterUnitId: kind === 'unit' ? id : null, requesterProjectId: kind === 'project' ? id : null };
  }

  /** The sender's own unit or project; with no unit named, their first one. */
  private async ownRequester(userId: string, kind: 'unit' | 'project', asked: string | undefined): Promise<string> {
    const choices = await this.directory.requesterChoices(userId);
    const mine = kind === 'unit' ? choices.units : choices.projects;
    const chosen = asked ?? (kind === 'unit' ? mine[0]?.id : undefined);
    if (!chosen || !mine.some((c) => c.id === chosen)) throw new TicketRequesterInvalidError();
    return chosen;
  }

  private async assertFiles(userId: string, fileIds: string[]): Promise<void> {
    for (const id of fileIds) await this.files.getOwned(id, userId);
  }

  private async patchOrFail(row: TicketRow, patch: Parameters<TicketRepository['patch']>[2], tx: Parameters<TicketRepository['patch']>[3]): Promise<void> {
    if (!(await this.tickets.patch(row.id, row.revision, patch, tx))) throw new TicketRevisionConflictError();
  }

  private async deskNames(ids: string[]): Promise<Map<string, DeskNames>> {
    return this.org.describeNodes([...new Set(ids)]);
  }

  private audit(actorId: string, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'ticket', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}

