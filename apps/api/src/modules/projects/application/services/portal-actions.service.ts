import { Injectable } from '@nestjs/common';
import { ALLOWED_UPLOAD_TYPES, PROJECT_PORTAL_ACTION_TOPIC, type PortalAction, type PortalChatReplyInput, type PortalCreateRequestInput, type PortalDecisionReplyInput, type PortalMessageInput, type PortalReasonInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { SecuritySettingsService } from '../../../../core/auth/application/security-settings.service';
import { FilesService, type IncomingFile } from '../../../../core/files/application/files.service';
import { Outbox } from '../../../../core/messaging/application/outbox';
import { ProjectChangeRepository } from '../../domain/contracts/project-change.repository';
import { ProjectOwnerLinkRepository } from '../../domain/contracts/project-owner-link.repository';
import { ProjectPortalRepository } from '../../domain/contracts/project-portal.repository';
import { ProjectThreadRepository } from '../../domain/contracts/project-thread.repository';
import { ProjectRecordRepository } from '../../domain/contracts/project-record.repository';
import { ProjectRequestMessageRepository } from '../../domain/contracts/project-request-message.repository';
import { ProjectRequestRepository } from '../../domain/contracts/project-request.repository';
import { PortalDecisionAnsweredError, PortalMessageEmptyError, PortalRequestsNotAllowedError, ProjectChangeStateError, ProjectRequestClosedError, ProjectRequestRejectError, ProjectRequestTurnError } from '../../domain/errors/project.errors';
import { allows } from '../../domain/rules/contract-figures';
import { canReject, holderOf, nextStep, stepKey } from '../../domain/rules/request-flow';
import type { RequestView } from '../../domain/types/project-request.types';
import { PROJECT_LOG } from '../messages/project.messages';
import { PortalRequestsReadService } from './portal-requests-read.service';
import { ProjectActivityService } from './project-activity.service';

const DEFAULT_DUE_DAYS = 7;

/** Who acts: a person of the owner party, from the live session, with where the call came from. */
export interface PortalActor {
  projectId: string;
  stakeholderId: string;
  name: string;
  email: string;
  ip: string | null;
  userAgent: string | null;
}

/** What one action leaves behind: the record in the portal's table, the line in the project log and the message for the team. */
interface Footprint {
  action: PortalAction;
  log: string;
  target: { kind: 'request' | 'change' | 'decision' | 'chat'; id: string; title: string };
  /** Team members to tell besides the project manager. */
  also?: string[];
  reason?: string;
}

/** What the owner party does in the portal. Each action is final, checked against what the manager shared and against whose turn it is, and written in one transaction with who did it, the log line and the team's notice. */
@Injectable()
export class PortalActionsService {
  constructor(
    private readonly requests: ProjectRequestRepository,
    private readonly messages: ProjectRequestMessageRepository,
    private readonly changes: ProjectChangeRepository,
    private readonly links: ProjectOwnerLinkRepository,
    private readonly portal: ProjectPortalRepository,
    private readonly read: PortalRequestsReadService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly outbox: Outbox,
    private readonly files: FilesService,
    private readonly settings: SecuritySettingsService,
    private readonly records: ProjectRecordRepository,
    private readonly threads: ProjectThreadRepository,
  ) {}

  /** A new request from the owner party, only while the manager allows it; the team sees it at once. */
  async createRequest(actor: PortalActor, input: PortalCreateRequestInput): Promise<string> {
    if (!(await this.links.find(actor.projectId))?.allowRequests) throw new PortalRequestsNotAllowedError();
    const dueAt = input.dueAt ? new Date(input.dueAt) : new Date(Date.now() + DEFAULT_DUE_DAYS * 86_400_000);
    return this.tx.run(async (tx) => {
      const id = await this.requests.insert(actor.projectId, { type: input.type, origin: 'owner', priority: 'medium', title: input.title, description: input.description, dueAt, sharedWithOwner: true, createdBy: null }, tx);
      await this.requests.addAction(id, { action: 'created', params: { by: actor.name }, side: 'owner', actorUserId: null }, tx);
      await this.leave(actor, { action: 'request_created', log: PROJECT_LOG.portalRequestCreated, target: { kind: 'request', id, title: input.title } }, tx);
      return id;
    });
  }

  /** The owner party answers the step it holds (accepts, confirms, sends what was asked): the request moves on. */
  async stepRequest(actor: PortalActor, id: string): Promise<void> {
    const request = await this.turnOf(actor, id);
    const next = nextStep(request);
    if (next === null) throw new ProjectRequestClosedError();
    await this.tx.run(async (tx) => {
      await this.moveIf(request, { patch: { step: next, rejectedByOwner: false }, action: { action: 'responded', params: { by: actor.name, step: stepKey(request, next) } } }, tx);
      await this.leave(actor, { action: 'request_step', log: PROJECT_LOG.portalRequestStep, target: { kind: 'request', id, title: request.title } }, tx);
    });
  }

  /** The owner party asks for changes on an approval it holds, with a reason: the step stays and is flagged for the team. */
  async rejectRequest(actor: PortalActor, id: string, input: PortalReasonInput): Promise<void> {
    const request = await this.turnOf(actor, id);
    if (!canReject(request)) throw new ProjectRequestRejectError();
    await this.tx.run(async (tx) => {
      await this.moveIf(request, { patch: { rejectedByOwner: true }, action: { action: 'rejected', params: { by: actor.name, note: input.reason } } }, tx);
      await this.leave(actor, { action: 'request_rejected', log: PROJECT_LOG.portalRequestRejected, target: { kind: 'request', id, title: request.title }, reason: input.reason }, tx);
    });
  }

  /** The owner party writes in the conversation of a shared request (text only, optionally an answer to a message of that request). */
  async writeMessage(actor: PortalActor, requestId: string, input: PortalMessageInput, incoming: IncomingFile[] = []): Promise<string> {
    const request = await this.read.sharedOne(actor.projectId, requestId);
    if (input.body === '' && incoming.length === 0) throw new PortalMessageEmptyError();
    if (input.parentId && !(await this.messages.find(requestId, input.parentId))) throw new NotFoundError('ProjectRequestMessage', input.parentId);
    const rules = { maxBytes: (await this.settings.get('maxUploadMb')) * 1024 * 1024, types: ALLOWED_UPLOAD_TYPES };
    const stored = await Promise.all(incoming.map((f) => this.files.upload(null, f, rules)));
    return this.tx.run(async (tx) => {
      const id = await this.messages.insert({ requestId, parentId: input.parentId, authorUserId: null, authorStakeholderId: actor.stakeholderId, authorName: actor.name, side: 'owner', body: input.body }, stored.map((f) => ({ fileId: f.id, name: f.originalName })), tx);
      await this.leave(actor, { action: 'request_message', log: PROJECT_LOG.portalRequestMessage, target: { kind: 'request', id: requestId, title: request.title } }, tx);
      return id;
    });
  }

  /** The owner party answers a message of the project's conversation that the team marked «visible to the client», while the portal shows that section: the answer is visible to both, a text only, in the thread of the message. Anything else is not found. */
  async replyChat(actor: PortalActor, messageId: string, input: PortalChatReplyInput): Promise<string> {
    if (!(await this.links.sharedSections(actor.projectId)).includes('chats')) throw new NotFoundError('PortalSection', 'chats');
    const parent = await this.threads.sharedParent(actor.projectId, messageId);
    if (!parent) throw new NotFoundError('ProjectChatMessage', messageId);
    return this.tx.run(async (tx) => {
      const id = await this.threads.insert({ threadId: parent.threadId, parentId: parent.id, authorUserId: null, owner: { stakeholderId: actor.stakeholderId, name: actor.name }, body: input.body, sharedWithOwner: true }, [], [], tx);
      await this.leave(actor, { action: 'chat_reply', log: PROJECT_LOG.portalChatReply, target: { kind: 'chat', id, title: input.body.slice(0, 120) }, also: parent.authorUserId ? [parent.authorUserId] : [] }, tx);
      return id;
    });
  }

  /** A change request the team sent: accept it, reject it (a reason is needed) or comment on it (a reason is needed, the request stays open). */
  async decideChange(actor: PortalActor, id: string, decision: 'accept' | 'reject' | 'comment', input?: PortalReasonInput): Promise<void> {
    const change = await this.changes.find(actor.projectId, id);
    if (!change || change.status === 'draft') throw new NotFoundError('ChangeRequest', id);
    if (!allows('approve', change.status)) throw new ProjectChangeStateError(change.status);
    const decided = decision === 'comment' ? {} : { status: decision === 'accept' ? ('approved' as const) : ('rejected' as const), decidedBy: null, decidedAt: new Date() };
    const outcome = { accept: ['change_accepted', PROJECT_LOG.portalChangeAccepted], reject: ['change_rejected', PROJECT_LOG.portalChangeRejected], comment: ['change_commented', PROJECT_LOG.portalChangeCommented] } as const;
    await this.tx.run(async (tx) => {
      if (decision !== 'comment' && !(await this.changes.updateIfStatus(id, 'sent', decided, tx))) throw new ProjectChangeStateError('decided');
      await this.leave(actor, { action: outcome[decision][0], log: outcome[decision][1], target: { kind: 'change', id, title: change.title }, ...(input ? { reason: input.reason } : {}) }, tx);
    });
  }

  /** The reply of the owner party to a decision the team flagged: accept, reject or comment (a note is needed unless accepting). It is final; the decision becomes «decided» when accepted or rejected. */
  async replyDecision(actor: PortalActor, id: string, input: PortalDecisionReplyInput): Promise<void> {
    const decision = await this.records.find(actor.projectId, id);
    if (!decision || decision.type !== 'dec' || !decision.sharedWithOwner) throw new NotFoundError('Decision', id);
    if (decision.data.ownerReply) throw new PortalDecisionAnsweredError();
    const outcome = { accept: ['decision_accepted', PROJECT_LOG.portalDecisionAccepted], reject: ['decision_rejected', PROJECT_LOG.portalDecisionRejected], comment: ['decision_commented', PROJECT_LOG.portalDecisionCommented] } as const;
    const reply = { answer: input.answer, note: input.note, at: new Date().toISOString(), by: actor.name };
    await this.tx.run(async (tx) => {
      await this.records.update(id, { data: { ...decision.data, ownerReply: reply }, ...(input.answer === 'comment' ? {} : { status: 'decided' }) }, tx);
      await this.leave(actor, { action: outcome[input.answer][0], log: outcome[input.answer][1], target: { kind: 'decision', id, title: decision.title }, ...(input.note ? { reason: input.note } : {}) }, tx);
    });
  }

  /** The shared request, only when the step is the owner party's. */
  private async turnOf(actor: PortalActor, id: string): Promise<RequestView> {
    const request = await this.read.sharedOne(actor.projectId, id);
    if (holderOf(request) !== 'owner') throw new ProjectRequestTurnError(String(holderOf(request)));
    return request;
  }

  private async moveIf(request: RequestView, change: { patch: Parameters<ProjectRequestRepository['update']>[1]; action: { action: string; params: Record<string, string> } }, tx: TransactionContext): Promise<void> {
    if (!(await this.requests.updateIfAtStep(request.id, request.step, change.patch, tx))) throw new ProjectRequestTurnError('moved');
    await this.requests.addAction(request.id, { ...change.action, side: 'owner', actorUserId: null }, tx);
  }

  private async leave(actor: PortalActor, f: Footprint, tx: TransactionContext): Promise<void> {
    const payload = { title: f.target.title, ...(f.reason ? { reason: f.reason } : {}) };
    await this.portal.addAction({ projectId: actor.projectId, stakeholderId: actor.stakeholderId, name: actor.name, email: actor.email, action: f.action, targetKind: f.target.kind, targetId: f.target.id, payload, ip: actor.ip, userAgent: actor.userAgent }, tx);
    await this.log.record({ projectId: actor.projectId, actorUserId: null, action: f.log, params: { name: actor.name, ...payload } }, tx);
    await this.outbox.enqueue(PROJECT_PORTAL_ACTION_TOPIC, { projectId: actor.projectId, action: f.action, targetKind: f.target.kind, targetId: f.target.id, title: f.target.title, name: actor.name, alsoUserIds: f.also ?? [] }, tx);
  }
}
