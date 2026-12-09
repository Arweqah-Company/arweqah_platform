import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectRequestMessageRepository } from '../../domain/contracts/project-request-message.repository';
import { ProjectRequestMessage, ProjectRequestMessageFile, ProjectRequestMessageLike } from '../../domain/entities/project-request-message.entities';
import type { MessageFileView, MessageView, MessageWrite } from '../../domain/types/project-request-message.types';

const toView = (m: ProjectRequestMessage, files: MessageFileView[], likedBy: string[]): MessageView => ({
  id: m.id, requestId: m.requestId, parentId: m.parentId, authorUserId: m.authorUserId, authorStakeholderId: m.authorStakeholderId, authorName: m.authorName, side: m.side === 'owner' ? 'owner' : 'team', body: m.body, edited: m.edited, deleted: m.deleted, createdAt: m.createdAt, files, likedBy,
});

@Injectable()
export class TypeOrmProjectRequestMessageRepository extends ProjectRequestMessageRepository {
  constructor(
    @InjectRepository(ProjectRequestMessage) private readonly repo: Repository<ProjectRequestMessage>,
    @InjectRepository(ProjectRequestMessageFile) private readonly files: Repository<ProjectRequestMessageFile>,
    @InjectRepository(ProjectRequestMessageLike) private readonly likes: Repository<ProjectRequestMessageLike>,
  ) {
    super();
  }

  async list(requestId: string): Promise<MessageView[]> {
    return this.assemble(await this.repo.find({ where: { requestId }, order: { createdAt: 'ASC', id: 'ASC' } }));
  }

  async lastTeamMessageAt(requestIds: string[]): Promise<Map<string, Date>> {
    if (requestIds.length === 0) return new Map();
    const rows = await this.repo.createQueryBuilder('m').select('m.request_id', 'requestId').addSelect('max(m.created_at)', 'at').where('m.request_id IN (:...requestIds) AND m.side = :side AND m.deleted = false', { requestIds, side: 'team' }).groupBy('m.request_id').getRawMany<{ requestId: string; at: Date }>();
    return new Map(rows.map((r) => [r.requestId, new Date(r.at)]));
  }

  async lastOf(requestIds: string[]): Promise<Map<string, MessageView>> {
    if (requestIds.length === 0) return new Map();
    const rows = await this.repo.createQueryBuilder('m').where('m.request_id IN (:...requestIds) AND m.deleted = false', { requestIds }).orderBy('m.created_at', 'DESC').getMany();
    const newest = new Map<string, ProjectRequestMessage>();
    for (const m of rows) if (!newest.has(m.requestId)) newest.set(m.requestId, m);
    return new Map([...newest].map(([id, m]) => [id, toView(m, [], [])]));
  }

  async find(requestId: string, id: string): Promise<MessageView | null> {
    const found = await this.repo.findOneBy({ id, requestId });
    return found ? (await this.assemble([found]))[0] ?? null : null;
  }

  async insert(data: MessageWrite, files: { fileId: string; name: string }[], tx: TransactionContext): Promise<string> {
    const manager = managerOf(tx, this.repo.manager);
    const saved = await manager.getRepository(ProjectRequestMessage).save({ ...data });
    for (const f of files) await manager.getRepository(ProjectRequestMessageFile).save({ messageId: saved.id, fileId: f.fileId, name: f.name });
    return saved.id;
  }

  async edit(id: string, body: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(ProjectRequestMessage, { id }, { body, edited: true });
  }

  async markDeleted(id: string, tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.update(ProjectRequestMessage, { id }, { body: '', deleted: true });
    await manager.delete(ProjectRequestMessageFile, { messageId: id });
  }

  async setLike(id: string, userId: string, liked: boolean, tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    if (liked) await manager.getRepository(ProjectRequestMessageLike).upsert({ messageId: id, userId }, ['messageId', 'userId']);
    else await manager.delete(ProjectRequestMessageLike, { messageId: id, userId });
  }

  async fileOf(messageId: string, entryId: string): Promise<string | null> {
    return (await this.files.findOneBy({ id: entryId, messageId }))?.fileId ?? null;
  }

  /** The files and the likes of the messages, in two reads for all of them. */
  private async assemble(rows: ProjectRequestMessage[]): Promise<MessageView[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const [files, likes] = await Promise.all([this.files.find({ where: { messageId: In(ids) }, order: { createdAt: 'ASC' } }), this.likes.find({ where: { messageId: In(ids) } })]);
    return rows.map((r) => toView(r, files.filter((f) => f.messageId === r.id).map((f) => ({ id: f.id, fileId: f.fileId, name: f.name })), likes.filter((l) => l.messageId === r.id).map((l) => l.userId)));
  }
}
