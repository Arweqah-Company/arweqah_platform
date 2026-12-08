import { Injectable } from '@nestjs/common';
import { projectKeyOf, type OwnerUpdateKind, type ProjectCreateRequestInput, type ProjectChangeDueInput, type ProjectRequestDto, type ProjectRequestPersonDto, type ProjectRespondRequestInput, type ProjectUpdateRequestInput } from '@arweqah-platform/shared';
import { OwnerUpdateNotifier } from './owner-update-notifier.service';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { FilesService } from '../../../../core/files/application/files.service';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectRequestRepository } from '../../domain/contracts/project-request.repository';
import { ProjectRequestAssigneeError, ProjectRequestClosedError, ProjectRequestOriginError, ProjectRequestRejectError, ProjectRequestTurnError } from '../../domain/errors/project.errors';
import { canReject, holderOf, isClosed, nextStep, stepKey } from '../../domain/rules/request-flow';
import type { RequestPatch, RequestView } from '../../domain/types/project-request.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';

const key = (action: string) => projectKeyOf('requests', action);
/** The team's actions on a request that the owner party is told about by e-mail (when it can see the request and the link says so). */
const OWNER_TOLD: Record<string, OwnerUpdateKind | undefined> = { advanced: 'advanced', cancelled: 'cancelled', shared: 'shared', due_changed: 'due_changed' };

const KEY = { view: key('view'), create: key('create'), edit: key('edit'), delete: key('delete'), advance: key('advance'), due: key('change_due'), recordReply: key('record_owner_reply'), attach: key('attach'), share: key('share_client'), fromOwner: key('view_from_owner'), assign: key('assign_from_owner'), cancel: key('cancel') };

/** One change to a request: who, which action, the new values, and the log line. */
interface Change {
  projectId: string;
  actorId: string;
  request: RequestView;
  patch: RequestPatch;
  log: { action: string; params?: Record<string, string>; side?: 'team' | 'owner' };
}

/** The team side of the requests tab: every method starts with `ProjectAccessService.guard`; a request the caller may not see is a 404. */
@Injectable()
export class ProjectRequestsService {
  constructor(
    private readonly repo: ProjectRequestRepository,
    private readonly members: ProjectMemberRepository,
    private readonly files: FilesService,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
    private readonly owner: OwnerUpdateNotifier,
  ) {}

  async list(projectId: string, actorId: string): Promise<ProjectRequestDto[]> {
    await this.access.guard(projectId, actorId, KEY.view);
    const seesOwner = (await this.access.of(actorId, projectId)).keys.includes(KEY.fromOwner);
    const rows = (await this.repo.list(projectId)).filter((r) => seesOwner || r.origin === 'team');
    return this.toDtos(rows);
  }

  async create(projectId: string, input: ProjectCreateRequestInput, actorId: string): Promise<string> {
    await this.access.guard(projectId, actorId, KEY.create);
    const canShare = (await this.access.of(actorId, projectId)).keys.includes(KEY.share);
    const id = await this.tx.run(async (tx) => {
      const made = await this.repo.insert(projectId, { type: input.type, origin: 'team', priority: input.priority, title: input.title, description: input.description, dueAt: new Date(input.dueAt), sharedWithOwner: canShare ? input.sharedWithOwner : true, createdBy: actorId }, tx);
      await this.repo.addAction(made, { action: 'created', params: {}, side: 'team', actorUserId: actorId }, tx);
      for (const fileId of input.fileIds) await this.attachIn({ requestId: made, fileId, actorId, tx });
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.requestCreated, params: { title: input.title } }, tx);
      await this.owner.queue({ projectId, requestId: made, kind: 'created', shared: canShare ? input.sharedWithOwner : true }, tx);
      return made;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.requestCreated, projectId, { requestId: id });
    return id;
  }

  async update(projectId: string, id: string, input: ProjectUpdateRequestInput, actorId: string): Promise<void> {
    const request = await this.open(projectId, id, actorId, { key: KEY.edit });
    await this.change({ projectId, actorId, request, patch: input, log: { action: 'edited' } });
  }

  /** The team moves a step it holds to the next one (also clears a rejection it has now answered). */
  async advance(projectId: string, id: string, actorId: string): Promise<void> {
    const request = await this.open(projectId, id, actorId, { key: KEY.advance });
    if (holderOf(request) !== 'team') throw new ProjectRequestTurnError(String(holderOf(request)));
    await this.moveOn({ projectId, actorId, request, patch: {}, log: { action: 'advanced' } });
  }

  /** The owner party's answer on a step it holds, recorded by a team member for them (with how it reached the team) and told to the owner party by e-mail: accept moves forward; reject (approval only, with a reason) keeps the step and flags it. */
  async respond(projectId: string, id: string, input: ProjectRespondRequestInput, actorId: string): Promise<void> {
    const request = await this.open(projectId, id, actorId, { key: KEY.recordReply });
    if (holderOf(request) !== 'owner') throw new ProjectRequestTurnError(String(holderOf(request)));
    if (input.decision === 'accept') return this.moveOn({ projectId, actorId, request, patch: {}, log: { action: 'responded', params: { note: input.note ?? '', via: input.via }, side: 'owner' } });
    if (!canReject(request)) throw new ProjectRequestRejectError();
    await this.change({ projectId, actorId, request, patch: { rejectedByOwner: true }, log: { action: 'rejected', params: { note: input.note ?? '', via: input.via }, side: 'owner' } });
  }

  async changeDue(projectId: string, id: string, input: ProjectChangeDueInput, actorId: string): Promise<void> {
    const request = await this.open(projectId, id, actorId, { key: KEY.due });
    await this.change({ projectId, actorId, request, patch: { dueAt: new Date(input.dueAt), dueReason: input.reason, remindedAt: null, dueDayNotifiedAt: null, overdueNotifiedAt: null }, log: { action: 'due_changed', params: { reason: input.reason, from: request.dueAt.toISOString(), to: input.dueAt } } });
  }

  async cancel(projectId: string, id: string, reason: string, actorId: string): Promise<void> {
    const request = await this.open(projectId, id, actorId, { key: KEY.cancel });
    await this.change({ projectId, actorId, request, patch: { cancelled: true }, log: { action: 'cancelled', params: { reason } } });
  }

  async share(projectId: string, id: string, shared: boolean, actorId: string): Promise<void> {
    const request = await this.open(projectId, id, actorId, { key: KEY.share });
    if (request.origin !== 'team') throw new ProjectRequestOriginError();
    await this.change({ projectId, actorId, request, patch: { sharedWithOwner: shared }, log: { action: shared ? 'shared' : 'unshared' } });
  }

  async assign(projectId: string, id: string, assigneeUserId: string | null, actorId: string): Promise<void> {
    const request = await this.open(projectId, id, actorId, { key: KEY.assign });
    if (request.origin !== 'owner') throw new ProjectRequestOriginError();
    if (assigneeUserId && !(await this.members.findByUser(projectId, assigneeUserId))) throw new ProjectRequestAssigneeError();
    const person = assigneeUserId ? (await this.people.describe([assigneeUserId])).get(assigneeUserId) : undefined;
    await this.change({ projectId, actorId, request, patch: { assigneeUserId }, log: { action: 'assigned', params: { name: person?.nameAr ?? '' } } });
  }

  async attach(projectId: string, id: string, fileId: string, actorId: string): Promise<void> {
    const request = await this.open(projectId, id, actorId, { key: KEY.attach });
    await this.tx.run(async (tx) => {
      const name = await this.attachIn({ requestId: request.id, fileId, actorId, tx });
      await this.repo.addAction(request.id, { action: 'attached', params: { name }, side: 'team', actorUserId: actorId }, tx);
      await this.owner.queue({ projectId, requestId: request.id, kind: 'attached', shared: request.sharedWithOwner }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.requestChanged, projectId, { requestId: id, action: 'attached' });
  }

  async remove(projectId: string, id: string, actorId: string): Promise<void> {
    const request = await this.open(projectId, id, actorId, { key: KEY.delete, closedOk: true });
    await this.tx.run(async (tx) => {
      await this.repo.softDelete(id, actorId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.requestDeleted, params: { title: request.title } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.requestDeleted, projectId, { requestId: id });
  }

  /** The stored file of a request attachment, for the preview window or the download. */
  async fileOf(projectId: string, id: string, entryId: string, actorId: string): Promise<StoredFile> {
    await this.open(projectId, id, actorId, { key: KEY.view, closedOk: true });
    const fileId = await this.repo.fileOf(id, entryId);
    if (!fileId) throw new NotFoundError('ProjectRequestFile', entryId);
    return this.files.getGranted(fileId);
  }

  /** The request, after the key check; a request from the owner party the caller may not see is a 404; a closed one cannot change unless `closedOk`. */
  async open(projectId: string, id: string, actorId: string, access: { key: string; closedOk?: boolean }): Promise<RequestView> {
    await this.access.guard(projectId, actorId, access.key);
    const request = await this.repo.find(projectId, id);
    const seesOwner = (await this.access.of(actorId, projectId)).keys.includes(KEY.fromOwner);
    if (!request || (request.origin === 'owner' && !seesOwner)) throw new NotFoundError('ProjectRequest', id);
    if (!access.closedOk && isClosed(request)) throw new ProjectRequestClosedError();
    return request;
  }

  private async moveOn(c: Change): Promise<void> {
    const next = nextStep(c.request);
    if (next === null) throw new ProjectRequestClosedError();
    await this.change({ ...c, patch: { ...c.patch, step: next, rejectedByOwner: false }, log: { ...c.log, params: { ...c.log.params, step: stepKey(c.request, next) } } });
  }

  private async change(c: Change): Promise<void> {
    await this.tx.run(async (tx) => {
      await this.repo.update(c.request.id, c.patch, tx);
      await this.repo.addAction(c.request.id, { action: c.log.action, params: c.log.params ?? {}, side: c.log.side ?? 'team', actorUserId: c.actorId }, tx);
      await this.log.record({ projectId: c.projectId, actorUserId: c.actorId, action: PROJECT_LOG.requestChanged, params: { title: c.request.title, what: c.log.action } }, tx);
      const kind = c.log.side === 'owner' ? 'recorded' : OWNER_TOLD[c.log.action];
      if (kind) await this.owner.queue({ projectId: c.projectId, requestId: c.request.id, kind, shared: c.patch.sharedWithOwner ?? c.request.sharedWithOwner }, tx);
    });
    this.auditor.emit(c.actorId, PROJECT_AUDIT.requestChanged, c.projectId, { requestId: c.request.id, action: c.log.action });
  }

  private async attachIn({ requestId, fileId, actorId, tx }: { requestId: string; fileId: string; actorId: string; tx: Parameters<ProjectRequestRepository['addFile']>[2] }): Promise<string> {
    const stored = await this.files.getOwned(fileId, actorId);
    await this.repo.addFile(requestId, { fileId: stored.id, name: stored.originalName, addedBy: actorId }, tx);
    return stored.originalName;
  }

  private async toDtos(rows: RequestView[]): Promise<ProjectRequestDto[]> {
    const ids = [...new Set(rows.flatMap((r) => [r.createdBy, r.assigneeUserId, ...r.actions.map((a) => a.actorUserId)].filter((v): v is string => !!v)))];
    const names = await this.people.describe(ids);
    const stored = new Map(await Promise.all([...new Set(rows.flatMap((r) => r.files.map((f) => f.fileId)))].map(async (id) => [id, await this.files.getGranted(id)] as const)));
    const person = (id: string | null): ProjectRequestPersonDto | null => {
      const n = id ? names.get(id) : undefined;
      return id && n ? { userId: id, nameAr: n.nameAr, nameEn: n.nameEn } : null;
    };
    return rows.map((r) => ({
      id: r.id, seq: r.seq, type: r.type, origin: r.origin, priority: r.priority, title: r.title, description: r.description, dueAt: r.dueAt.toISOString(), dueReason: r.dueReason, step: r.step, cancelled: r.cancelled,
      holder: holderOf(r), sharedWithOwner: r.sharedWithOwner, rejectedByOwner: r.rejectedByOwner, assignee: person(r.assigneeUserId), createdBy: person(r.createdBy), createdAt: r.createdAt.toISOString(),
      files: r.files.map((f) => ({ id: f.id, name: f.name, size: stored.get(f.fileId)?.size ?? null, contentType: stored.get(f.fileId)?.contentType ?? null, addedAt: f.addedAt.toISOString() })),
      actions: r.actions.map((a) => ({ id: a.id, action: a.action as ProjectRequestDto['actions'][number]['action'], params: a.params, side: a.side, actor: person(a.actorUserId), at: a.at.toISOString() })),
    }));
  }
}
