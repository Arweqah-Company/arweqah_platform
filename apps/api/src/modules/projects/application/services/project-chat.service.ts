import { Injectable } from '@nestjs/common';
import { CHAT_PROJECT_REF, chatMentions, projectKeyOf, type ChatMessageDto, type ChatPersonDto, type ChatThreadDto, type ChatThreadRowDto, type ChatThreadsDto, type CreateChatMessageInput, type PortalChatsDto } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { NotificationsService } from '../../../../core/notifications/application/notifications.service';
import { FilesService } from '../../../../core/files/application/files.service';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectThreadRepository } from '../../domain/contracts/project-thread.repository';
import { ProjectChatMessageOwnError } from '../../domain/errors/project.errors';
import type { ChatMessageView, ThreadSummaryView } from '../../domain/types/project-thread.types';
import { PROJECT_AUDIT } from '../messages/project.messages';
import { toChatMessage, toPortalChat, toThreadRow, type ThreadHead } from '../transformers/project-chat.transformer';
import { ProjectAccessService } from './project-access.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectRecordsService } from './project-records.service';
import { ProjectRequestsService } from './project-requests.service';
import { ProjectRequestMessageRepository } from '../../domain/contracts/project-request-message.repository';

const key = (action: string) => projectKeyOf('chat', action);
const KEY = { view: key('view'), write: key('write'), reply: key('reply'), mention: key('mention'), attach: key('attach'), markRead: key('mark_read'), deleteOwn: key('delete_own'), deleteAny: key('delete_any'), share: key('share_thread') };
/** The kinds of the records tab that live in the records table, so can have a thread. */
const THREAD_TYPES = ['risk', 'dec', 'meet', 'lesson', 'corr'];

/** One message of one thread of one project. */
export interface ChatTarget {
  projectId: string;
  ref: string;
  messageId: string;
}

/** The conversations tab: the project's own conversation and one per item of the records tab the caller may read. Every method starts with `ProjectAccessService.guard`; an item the caller may not read is a 404. A message is marked «visible to the client» only by someone holding the share key. */
@Injectable()
export class ProjectChatService {
  constructor(
    private readonly repo: ProjectThreadRepository,
    private readonly records: ProjectRecordsService,
    private readonly requests: ProjectRequestsService,
    private readonly requestMessages: ProjectRequestMessageRepository,
    private readonly members: ProjectMemberRepository,
    private readonly files: FilesService,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /** The inbox: the project's conversation first, then the readable items of the records tab, with their last message and what the caller has not read. */
  async threads(projectId: string, actorId: string): Promise<ChatThreadsDto> {
    await this.access.guard(projectId, actorId, KEY.view);
    const [summaries, list] = await Promise.all([this.repo.summaries(projectId, actorId), this.records.list(projectId, {}, actorId)]);
    const names = await this.people.describe(summaries.flatMap((s) => (s.lastAuthorUserId ? [s.lastAuthorUserId] : [])));
    const row = (head: ThreadHead, s?: ThreadSummaryView): ChatThreadRowDto => toThreadRow(head, s, names);
    const by = new Map(summaries.map((s) => [s.recordId, s]));
    const items = list.rows.filter((r) => THREAD_TYPES.includes(r.type)).map((r) => row({ ref: r.id, kind: 'record', title: r.title, recordType: r.type }, by.get(r.id)));
    const asked = await this.requestRows(projectId, actorId);
    const rows = [row({ ref: CHAT_PROJECT_REF, kind: 'project', title: '', recordType: null }, by.get(null)), ...[...items, ...asked].sort((a, b) => (b.lastAt ?? '').localeCompare(a.lastAt ?? ''))];
    return { rows, unreadTotal: rows.reduce((a, r) => a + r.unread, 0), mentionsTotal: rows.reduce((a, r) => a + r.mentions, 0) };
  }

  /** The requests whose conversation the caller may read (the ones shared with the owner party or that came from it), each with its newest message: the conversation is continued through the request's own messages. */
  private async requestRows(projectId: string, actorId: string): Promise<ChatThreadRowDto[]> {
    const keys = (await this.access.of(actorId, projectId)).keys;
    if (!keys.includes(projectKeyOf('requests', 'view'))) return [];
    const shown = (await this.requests.list(projectId, actorId)).filter((r) => r.origin === 'owner' || r.sharedWithOwner);
    const last = await this.requestMessages.lastOf(shown.map((r) => r.id));
    const names = await this.people.describe([...last.values()].flatMap((m) => (m.authorUserId ? [m.authorUserId] : [])));
    return shown.map((r) => {
      const m = last.get(r.id);
      const summary: ThreadSummaryView | undefined = m ? { recordId: null, lastBody: m.body, lastAt: m.createdAt, lastAuthorUserId: m.authorUserId, lastOwnerName: m.side === 'owner' ? m.authorName : null, unread: 0, mentions: 0 } : undefined;
      return toThreadRow({ ref: r.id, kind: 'request', title: r.title, recordType: r.type, seq: r.seq }, summary, names);
    });
  }

  /** The thread with its messages; reading it does not mark it read (the screen does, by its own call). */
  async thread(projectId: string, ref: string, actorId: string): Promise<ChatThreadDto> {
    await this.access.guard(projectId, actorId, KEY.view);
    const recordId = await this.recordOf(projectId, ref, actorId);
    const found = await this.repo.find(projectId, recordId);
    const [inbox, messages, readAt] = await Promise.all([this.threads(projectId, actorId), found ? this.repo.messages(found.id) : [], found ? this.repo.readAt(found.id, actorId) : null]);
    const thread = inbox.rows.find((r) => r.ref === ref);
    if (!thread) throw new NotFoundError('ProjectThread', ref);
    return { thread, messages: await this.toDtos(messages, actorId), readAt: readAt?.toISOString() ?? null };
  }

  async send(projectId: string, ref: string, input: CreateChatMessageInput, actorId: string): Promise<string> {
    await this.access.guard(projectId, actorId, input.parentId ? KEY.reply : KEY.write);
    const recordId = await this.recordOf(projectId, ref, actorId);
    await this.assertExtras(projectId, input, actorId);
    const mentions = await this.teamMentions(projectId, input.body);
    const stored = await Promise.all(input.fileIds.map((id) => this.files.getOwned(id, actorId)));
    const id = await this.tx.run(async (tx) => {
      const threadId = await this.repo.ensure(projectId, recordId, tx);
      if (input.parentId && !(await this.repo.message(threadId, input.parentId))) throw new NotFoundError('ProjectChatMessage', input.parentId);
      return this.repo.insert({ threadId, parentId: input.parentId, authorUserId: actorId, body: input.body, sharedWithOwner: input.sharedWithOwner }, stored.map((f) => ({ fileId: f.id, name: f.originalName })), mentions, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.chatMessage, projectId, { ref, messageId: id, action: 'written', shared: input.sharedWithOwner });
    await this.tellMentioned({ projectId, ref, actorId }, mentions);
    return id;
  }

  async edit(target: ChatTarget, body: string, actorId: string): Promise<void> {
    const { projectId, ref, messageId } = target;
    await this.access.guard(projectId, actorId, KEY.write);
    const message = await this.open(target, actorId);
    if (message.authorUserId !== actorId || message.deleted) throw new ProjectChatMessageOwnError();
    if (chatMentions(body).length > 0) await this.access.assertKey(actorId, projectId, KEY.mention);
    const mentions = await this.teamMentions(projectId, body);
    await this.tx.run((tx) => this.repo.edit(messageId, body, mentions, tx));
    this.auditor.emit(actorId, PROJECT_AUDIT.chatMessage, projectId, { ref, messageId, action: 'edited' });
    await this.tellMentioned({ projectId, ref, actorId }, mentions.filter((id) => !message.mentions.includes(id)));
  }

  async remove(target: ChatTarget, actorId: string): Promise<void> {
    const { projectId, ref, messageId } = target;
    await this.access.guard(projectId, actorId, KEY.view);
    const message = await this.open(target, actorId);
    await this.access.assertKey(actorId, projectId, message.authorUserId === actorId ? KEY.deleteOwn : KEY.deleteAny);
    if (message.deleted) return;
    await this.tx.run((tx) => this.repo.markDeleted(messageId, tx));
    this.auditor.emit(actorId, PROJECT_AUDIT.chatMessage, projectId, { ref, messageId, action: 'deleted' });
  }

  /** Marks one message «visible to the client», or takes the mark off: the key of sharing, not of writing. */
  async share(target: ChatTarget, shared: boolean, actorId: string): Promise<void> {
    const { projectId, ref, messageId } = target;
    await this.access.guard(projectId, actorId, KEY.share);
    const message = await this.open(target, actorId);
    if (message.deleted) throw new NotFoundError('ProjectChatMessage', messageId);
    await this.tx.run((tx) => this.repo.setShared(messageId, shared, tx));
    this.auditor.emit(actorId, PROJECT_AUDIT.chatMessage, projectId, { ref, messageId, action: shared ? 'shared' : 'unshared' });
  }

  /** Opening a thread counts as reading it: no key beyond the view. */
  async read(projectId: string, ref: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.view);
    const found = await this.repo.find(projectId, await this.recordOf(projectId, ref, actorId));
    if (found) await this.tx.run((tx) => this.repo.markRead(found.id, actorId, tx));
  }

  async readAll(projectId: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.markRead);
    await this.tx.run((tx) => this.repo.markAllRead(projectId, actorId, tx));
  }

  /** Tells each person a message mentions (but not its writer) in the bell: who, and in which conversation; the link opens that thread. A mention that was already told (an edit that keeps it) is not repeated, because only the new ones are passed. */
  private async tellMentioned(at: { projectId: string; ref: string; actorId: string }, mentioned: string[]): Promise<void> {
    const userIds = mentioned.filter((id) => id !== at.actorId);
    if (userIds.length === 0) return;
    const [writer, where] = await Promise.all([this.people.describe([at.actorId]), this.conversationName(at)]);
    const who = writer.get(at.actorId);
    await this.notifications.notify({
      userIds,
      titleAr: 'إشارة إليك في محادثة المشروع', titleEn: 'You were mentioned in a project conversation',
      bodyAr: `${who?.nameAr ?? ''}: ${where.ar}`, bodyEn: `${who?.nameEn ?? ''}: ${where.en}`,
      link: `/projects/${at.projectId}/chat?thread=${at.ref}`,
    });
  }

  private async conversationName(at: { projectId: string; ref: string; actorId: string }): Promise<{ ar: string; en: string }> {
    if (at.ref === CHAT_PROJECT_REF) return { ar: 'محادثة المشروع', en: 'The project conversation' };
    const title = (await this.records.get(at.projectId, at.ref, at.actorId)).title;
    return { ar: title, en: title };
  }

  /** The people of the team a message may mention, matching the search. */
  async peopleOf(projectId: string, search: string, actorId: string): Promise<ChatPersonDto[]> {
    await this.access.guard(projectId, actorId, KEY.view);
    const named = await this.teamNames(projectId);
    const term = search.trim().toLowerCase();
    return [...named].map(([id, n]) => ({ id, name: n.nameAr })).filter((p) => !term || p.name.toLowerCase().includes(term));
  }

  /** The stored file of a message attachment, for the preview window or the download. */
  async fileOf(target: ChatTarget, entryId: string, actorId: string): Promise<StoredFile> {
    await this.access.guard(target.projectId, actorId, KEY.view);
    await this.open(target, actorId);
    const fileId = await this.repo.fileOf(target.messageId, entryId);
    if (!fileId) throw new NotFoundError('ProjectChatFile', entryId);
    return this.files.getGranted(fileId);
  }

  /** What the owner party reads: the messages marked «visible to the client». The portal's guard decides who may ask, and its section switch whether. */
  async ownerChats(projectId: string, viewer: string | null = null): Promise<PortalChatsDto> {
    const shared = await this.repo.shared(projectId);
    const ids = shared.flatMap((m) => [...(m.authorUserId ? [m.authorUserId] : []), ...chatMentions(m.body)]);
    const names = await this.people.describe(ids);
    return { rows: toPortalChat(shared, (id) => names.get(id)?.nameAr, viewer) };
  }

  /** The record behind a thread (null for the project's own); a record that is not there, not a kind that has a thread, or not readable by the caller is a 404. */
  private async recordOf(projectId: string, ref: string, actorId: string): Promise<string | null> {
    if (ref === CHAT_PROJECT_REF) return null;
    const record = await this.records.get(projectId, ref, actorId);
    if (!THREAD_TYPES.includes(record.type)) throw new NotFoundError('ProjectThread', ref);
    return record.id;
  }

  private async open(target: ChatTarget, actorId: string): Promise<ChatMessageView> {
    const found = await this.repo.find(target.projectId, await this.recordOf(target.projectId, target.ref, actorId));
    const message = found ? await this.repo.message(found.id, target.messageId) : null;
    if (!message) throw new NotFoundError('ProjectChatMessage', target.messageId);
    return message;
  }

  /** What a message needs beyond writing: the key of each extra it uses. */
  private async assertExtras(projectId: string, input: CreateChatMessageInput, actorId: string): Promise<void> {
    if (input.fileIds.length > 0) await this.access.assertKey(actorId, projectId, KEY.attach);
    if (chatMentions(input.body).length > 0) await this.access.assertKey(actorId, projectId, KEY.mention);
    if (input.sharedWithOwner) await this.access.assertKey(actorId, projectId, KEY.share);
  }

  private async teamNames(projectId: string): Promise<Map<string, { nameAr: string; nameEn: string }>> {
    const members = await this.members.list(projectId);
    return this.people.describe(members.map((m) => m.userId));
  }

  /** The people a text mentions who are on the team: a mention of anyone else is just text. */
  private async teamMentions(projectId: string, body: string): Promise<string[]> {
    const wanted = chatMentions(body);
    if (wanted.length === 0) return [];
    const team = new Set((await this.members.list(projectId)).map((m) => m.userId.toLowerCase()));
    return wanted.filter((id) => team.has(id));
  }

  private async toDtos(rows: ChatMessageView[], actorId: string): Promise<ChatMessageDto[]> {
    const names = await this.people.describe(rows.flatMap((m) => [...(m.authorUserId ? [m.authorUserId] : []), ...m.mentions]));
    const stored = new Map(await Promise.all([...new Set(rows.flatMap((m) => m.files.map((f) => f.fileId)))].map(async (id) => [id, await this.files.getGranted(id)] as const)));
    const sizeOf = (fileId: string) => ({ size: stored.get(fileId)?.size ?? null, contentType: stored.get(fileId)?.contentType ?? null });
    return rows.map((m) => toChatMessage(m, names, { actorId, sizeOf }));
  }
}
