import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectThreadRepository } from '../../domain/contracts/project-thread.repository';
import { ProjectThread, ProjectThreadMention, ProjectThreadMessage, ProjectThreadMessageFile, ProjectThreadRead } from '../../domain/entities/project-thread.entities';
import type { ChatMessageView, ChatMessageWrite, SharedChatView, SharedParentView, ThreadSummaryView, ThreadView } from '../../domain/types/project-thread.types';

const SUMMARIES = `
  SELECT t.record_id AS "recordId", last.body AS "lastBody", last.created_at AS "lastAt", last.author_user_id AS "lastAuthor", last.author_name AS "lastOwnerName",
         COALESCE(u.unread, 0)::int AS unread, COALESCE(u.mentions, 0)::int AS mentions
    FROM project_threads t
    LEFT JOIN LATERAL (SELECT m.body, m.created_at, m.author_user_id, m.author_name FROM project_thread_messages m WHERE m.thread_id = t.id AND m.deleted = false ORDER BY m.created_at DESC, m.id DESC LIMIT 1) last ON true
    LEFT JOIN project_thread_reads r ON r.thread_id = t.id AND r.user_id = $2
    LEFT JOIN LATERAL (
      SELECT count(*) AS unread, count(*) FILTER (WHERE EXISTS (SELECT 1 FROM project_thread_mentions pm WHERE pm.message_id = m.id AND pm.user_id = $2)) AS mentions
        FROM project_thread_messages m
       WHERE m.thread_id = t.id AND m.deleted = false AND m.author_user_id IS DISTINCT FROM $2 AND (r.read_at IS NULL OR m.created_at > r.read_at)) u ON true
   WHERE t.project_id = $1`;

const SHARED = `
  SELECT m.id, m.parent_id AS "parentId", t.record_id AS "recordId", rec.title AS "recordTitle", COALESCE(rec.shared_with_owner, false) AS "recordShared",
         m.author_user_id AS "authorUserId", m.side, m.author_name AS "authorName", m.author_stakeholder_id AS "authorStakeholderId", m.body, m.created_at AS "createdAt"
    FROM project_thread_messages m
    JOIN project_threads t ON t.id = m.thread_id
    LEFT JOIN project_records rec ON rec.id = t.record_id
   WHERE t.project_id = $1 AND m.shared_with_owner = true AND m.deleted = false
   ORDER BY m.created_at, m.id`;

@Injectable()
export class TypeOrmProjectThreadRepository extends ProjectThreadRepository {
  constructor(
    @InjectRepository(ProjectThread) private readonly threads: Repository<ProjectThread>,
    @InjectRepository(ProjectThreadMessage) private readonly repo: Repository<ProjectThreadMessage>,
    @InjectRepository(ProjectThreadMessageFile) private readonly files: Repository<ProjectThreadMessageFile>,
    @InjectRepository(ProjectThreadMention) private readonly mentions: Repository<ProjectThreadMention>,
    @InjectRepository(ProjectThreadRead) private readonly reads: Repository<ProjectThreadRead>,
  ) {
    super();
  }

  async find(projectId: string, recordId: string | null): Promise<ThreadView | null> {
    const found = await this.threads.findOneBy({ projectId, recordId: recordId ?? IsNull() });
    return found ? { id: found.id, projectId: found.projectId, recordId: found.recordId } : null;
  }

  async ensure(projectId: string, recordId: string | null, tx: TransactionContext): Promise<string> {
    const manager = managerOf(tx, this.threads.manager);
    await manager.query('SELECT id FROM projects WHERE id = $1 FOR UPDATE', [projectId]);
    const repo = manager.getRepository(ProjectThread);
    const found = await repo.findOneBy({ projectId, recordId: recordId ?? IsNull() });
    return found ? found.id : (await repo.save({ projectId, recordId })).id;
  }

  async summaries(projectId: string, userId: string): Promise<ThreadSummaryView[]> {
    const rows = await this.threads.query<{ recordId: string | null; lastBody: string | null; lastAt: Date | null; lastAuthor: string | null; lastOwnerName: string | null; unread: number; mentions: number }[]>(SUMMARIES, [projectId, userId]);
    return rows.map((r) => ({ recordId: r.recordId, lastBody: r.lastBody, lastAt: r.lastAt ? new Date(r.lastAt) : null, lastAuthorUserId: r.lastAuthor, lastOwnerName: r.lastOwnerName, unread: r.unread, mentions: r.mentions }));
  }

  async readAt(threadId: string, userId: string): Promise<Date | null> {
    return (await this.reads.findOneBy({ threadId, userId }))?.readAt ?? null;
  }

  async messages(threadId: string): Promise<ChatMessageView[]> {
    return this.assemble(await this.repo.find({ where: { threadId }, order: { createdAt: 'ASC', id: 'ASC' } }));
  }

  async message(threadId: string, id: string): Promise<ChatMessageView | null> {
    const found = await this.repo.findOneBy({ id, threadId });
    return found ? ((await this.assemble([found]))[0] ?? null) : null;
  }

  async insert(data: ChatMessageWrite, files: { fileId: string; name: string }[], mentions: string[], tx: TransactionContext): Promise<string> {
    const manager = managerOf(tx, this.repo.manager);
    const { owner, ...rest } = data;
    const saved = await manager.getRepository(ProjectThreadMessage).save({ ...rest, ...(owner ? { side: 'owner', authorStakeholderId: owner.stakeholderId, authorName: owner.name } : {}) });
    for (const f of files) await manager.getRepository(ProjectThreadMessageFile).save({ messageId: saved.id, fileId: f.fileId, name: f.name });
    for (const userId of mentions) await manager.getRepository(ProjectThreadMention).save({ messageId: saved.id, userId });
    return saved.id;
  }

  async edit(id: string, body: string, mentions: string[], tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.update(ProjectThreadMessage, { id }, { body, edited: true });
    await manager.delete(ProjectThreadMention, { messageId: id });
    for (const userId of mentions) await manager.getRepository(ProjectThreadMention).save({ messageId: id, userId });
  }

  async markDeleted(id: string, tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.update(ProjectThreadMessage, { id }, { body: '', deleted: true, sharedWithOwner: false });
    await manager.delete(ProjectThreadMessageFile, { messageId: id });
    await manager.delete(ProjectThreadMention, { messageId: id });
  }

  async setShared(id: string, shared: boolean, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(ProjectThreadMessage, { id }, { sharedWithOwner: shared });
  }

  async markRead(threadId: string, userId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectThreadRead).upsert({ threadId, userId, readAt: new Date() }, ['threadId', 'userId']);
  }

  async markAllRead(projectId: string, userId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).query('INSERT INTO project_thread_reads (thread_id, user_id, read_at) SELECT id, $2, now() FROM project_threads WHERE project_id = $1 ON CONFLICT (thread_id, user_id) DO UPDATE SET read_at = EXCLUDED.read_at', [projectId, userId]);
  }

  async fileOf(messageId: string, entryId: string): Promise<string | null> {
    return (await this.files.findOneBy({ id: entryId, messageId }))?.fileId ?? null;
  }

  async shared(projectId: string): Promise<SharedChatView[]> {
    const rows = await this.threads.query<(Omit<SharedChatView, 'createdAt'> & { createdAt: Date })[]>(SHARED, [projectId]);
    return rows.map((r) => ({ ...r, side: r.side === 'owner' ? 'owner' : 'team', createdAt: new Date(r.createdAt) }));
  }

  async sharedParent(projectId: string, messageId: string): Promise<SharedParentView | null> {
    const rows = await this.threads.query<SharedParentView[]>('SELECT m.id, m.thread_id AS "threadId", m.author_user_id AS "authorUserId" FROM project_thread_messages m JOIN project_threads t ON t.id = m.thread_id WHERE t.project_id = $1 AND m.id = $2 AND m.shared_with_owner = true AND m.deleted = false', [projectId, messageId]);
    return rows[0] ?? null;
  }

  /** The files and mentions of the messages, in two reads for all of them. */
  private async assemble(rows: ProjectThreadMessage[]): Promise<ChatMessageView[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const [files, mentions] = await Promise.all([this.files.find({ where: { messageId: In(ids) }, order: { createdAt: 'ASC' } }), this.mentions.find({ where: { messageId: In(ids) } })]);
    return rows.map((m) => ({
      id: m.id, threadId: m.threadId, parentId: m.parentId, authorUserId: m.authorUserId, side: m.side === 'owner' ? 'owner' : 'team', authorName: m.authorName, body: m.body, sharedWithOwner: m.sharedWithOwner, edited: m.edited, deleted: m.deleted, createdAt: m.createdAt,
      files: files.filter((f) => f.messageId === m.id).map((f) => ({ id: f.id, fileId: f.fileId, name: f.name })),
      mentions: mentions.filter((x) => x.messageId === m.id).map((x) => x.userId),
    }));
  }
}
