import { Injectable } from '@nestjs/common';
import { projectKeyOf, type ProjectCreateRequestMessageInput, type ProjectRequestMessageDto, type ProjectRequestPersonDto } from '@arweqah-platform/shared';
import { OwnerUpdateNotifier } from './owner-update-notifier.service';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { FilesService } from '../../../../core/files/application/files.service';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
import { ProjectRequestMessageRepository } from '../../domain/contracts/project-request-message.repository';
import { ProjectRequestMessageOwnError, ProjectRequestNotSharedError } from '../../domain/errors/project.errors';
import type { MessageView } from '../../domain/types/project-request-message.types';
import type { RequestView } from '../../domain/types/project-request.types';
import { PROJECT_AUDIT } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectRequestsService } from './project-requests.service';

const key = (action: string) => projectKeyOf('chat', action);
const REQUESTS_VIEW = projectKeyOf('requests', 'view');
const RECORD = projectKeyOf('requests', 'record_owner_reply');
const KEY = { view: key('view'), write: key('write'), reply: key('reply'), attach: key('attach'), deleteOwn: key('delete_own'), deleteAny: key('delete_any') };

/** One message of one request of one project. */
export interface MessageTarget {
  projectId: string;
  requestId: string;
  messageId: string;
}

/** The team side of the conversation inside a request. Keys are the team role's «Conversations» keys; the request is found through the requests service (so a request the caller may not see is a 404), and only a request shared with the owner party (or one that came from it) has a conversation. */
@Injectable()
export class ProjectRequestMessagesService {
  constructor(
    private readonly repo: ProjectRequestMessageRepository,
    private readonly requests: ProjectRequestsService,
    private readonly files: FilesService,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
    private readonly owner: OwnerUpdateNotifier,
  ) {}

  async list(projectId: string, requestId: string, actorId: string): Promise<ProjectRequestMessageDto[]> {
    await this.request(projectId, requestId, actorId, KEY.view);
    return this.toDtos(await this.repo.list(requestId), actorId);
  }

  async create(projectId: string, requestId: string, input: ProjectCreateRequestMessageInput, actorId: string): Promise<string> {
    const request = await this.request(projectId, requestId, actorId, input.parentId ? KEY.reply : KEY.write);
    if (input.onBehalf) await this.access.assertKey(actorId, projectId, RECORD);
    if (input.fileIds.length > 0) await this.access.assertKey(actorId, projectId, KEY.attach);
    if (input.parentId && !(await this.repo.find(requestId, input.parentId))) throw new NotFoundError('ProjectRequestMessage', input.parentId);
    const stored = await Promise.all(input.fileIds.map((id) => this.files.getOwned(id, actorId)));
    const id = await this.tx.run(async (tx) => {
      const made = await this.repo.insert({ requestId, parentId: input.parentId, authorUserId: actorId, side: input.onBehalf ? 'owner' : 'team', body: input.body }, stored.map((f) => ({ fileId: f.id, name: f.originalName })), tx);
      await this.owner.queue({ projectId, requestId, kind: input.onBehalf ? 'recorded' : 'message', shared: request.sharedWithOwner }, tx);
      return made;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.requestMessage, projectId, { requestId, messageId: id, action: 'written' });
    return id;
  }

  async edit(target: MessageTarget, body: string, actorId: string): Promise<void> {
    const { projectId, requestId, messageId } = target;
    await this.request(projectId, requestId, actorId, KEY.write);
    const message = await this.message(requestId, messageId);
    if (message.authorUserId !== actorId || message.deleted) throw new ProjectRequestMessageOwnError();
    await this.tx.run((tx) => this.repo.edit(messageId, body, tx));
    this.auditor.emit(actorId, PROJECT_AUDIT.requestMessage, projectId, { requestId, messageId, action: 'edited' });
  }

  async remove(target: MessageTarget, actorId: string): Promise<void> {
    const { projectId, requestId, messageId } = target;
    await this.request(projectId, requestId, actorId, KEY.view);
    const message = await this.message(requestId, messageId);
    const mine = message.authorUserId === actorId;
    await this.access.assertKey(actorId, projectId, mine ? KEY.deleteOwn : KEY.deleteAny);
    if (message.deleted) return;
    await this.tx.run((tx) => this.repo.markDeleted(messageId, tx));
    this.auditor.emit(actorId, PROJECT_AUDIT.requestMessage, projectId, { requestId, messageId, action: 'deleted' });
  }

  async like(target: MessageTarget, liked: boolean, actorId: string): Promise<void> {
    const { projectId, requestId, messageId } = target;
    await this.request(projectId, requestId, actorId, KEY.write);
    const message = await this.message(requestId, messageId);
    if (message.deleted) throw new NotFoundError('ProjectRequestMessage', messageId);
    await this.tx.run((tx) => this.repo.setLike(messageId, actorId, liked, tx));
  }

  /** The stored file of a message attachment, for the preview window or the download. */
  async fileOf(projectId: string, requestId: string, entry: { messageId: string; entryId: string }, actorId: string): Promise<StoredFile> {
    await this.request(projectId, requestId, actorId, KEY.view);
    const fileId = await this.repo.fileOf(entry.messageId, entry.entryId);
    if (!fileId || !(await this.repo.find(requestId, entry.messageId))) throw new NotFoundError('ProjectRequestMessageFile', entry.entryId);
    return this.files.getGranted(fileId);
  }

  private async request(projectId: string, requestId: string, actorId: string, requiredKey: string): Promise<RequestView> {
    const request = await this.requests.open(projectId, requestId, actorId, { key: REQUESTS_VIEW, closedOk: true });
    await this.access.assertKey(actorId, projectId, requiredKey);
    if (request.origin === 'team' && !request.sharedWithOwner) throw new ProjectRequestNotSharedError();
    return request;
  }

  private async message(requestId: string, id: string): Promise<MessageView> {
    const found = await this.repo.find(requestId, id);
    if (!found) throw new NotFoundError('ProjectRequestMessage', id);
    return found;
  }

  private async toDtos(rows: MessageView[], actorId: string): Promise<ProjectRequestMessageDto[]> {
    const names = await this.people.describe([...new Set(rows.flatMap((m) => (m.authorUserId ? [m.authorUserId] : [])))]);
    const stored = new Map(await Promise.all([...new Set(rows.flatMap((m) => m.files.map((f) => f.fileId)))].map(async (id) => [id, await this.files.getGranted(id)] as const)));
    const person = (id: string | null): ProjectRequestPersonDto | null => {
      const n = id ? names.get(id) : undefined;
      return id && n ? { userId: id, nameAr: n.nameAr, nameEn: n.nameEn } : null;
    };
    return rows.map((m) => ({
      id: m.id, parentId: m.parentId, recordedBy: m.side === 'owner' && !m.authorName ? person(m.authorUserId) : null, author: m.side === 'owner' && m.authorName ? { userId: m.authorStakeholderId ?? '', nameAr: m.authorName, nameEn: m.authorName } : (m.side === 'owner' ? null : person(m.authorUserId)), side: m.side, body: m.body, edited: m.edited, deleted: m.deleted, createdAt: m.createdAt.toISOString(),
      files: m.files.map((f) => ({ id: f.id, name: f.name, size: stored.get(f.fileId)?.size ?? null, contentType: stored.get(f.fileId)?.contentType ?? null })),
      likes: m.likedBy.length, liked: m.likedBy.includes(actorId), mine: m.authorUserId === actorId,
    }));
  }
}
