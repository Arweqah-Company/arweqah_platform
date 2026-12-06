import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThanOrEqual, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectRequestRepository } from '../../domain/contracts/project-request.repository';
import { ProjectRequest, ProjectRequestAction, ProjectRequestFile } from '../../domain/entities/project-request.entities';
import type { RequestActionView, RequestNotices, RequestNoticeTarget, RequestActionWrite, RequestFileView, RequestPatch, RequestView, RequestWrite } from '../../domain/types/project-request.types';

const toAction = (a: ProjectRequestAction): RequestActionView => ({ id: a.id, action: a.action, params: a.params, side: a.side === 'owner' ? 'owner' : 'team', actorUserId: a.actorUserId, at: a.createdAt });
const toFile = (f: ProjectRequestFile): RequestFileView => ({ id: f.id, fileId: f.fileId, name: f.name, addedAt: f.createdAt });

const toView = (r: ProjectRequest, actions: RequestActionView[], files: RequestFileView[]): RequestView => ({
  id: r.id, projectId: r.projectId, seq: r.seq, type: r.type as RequestView['type'], origin: r.origin as RequestView['origin'], priority: r.priority as RequestView['priority'], title: r.title, description: r.description,
  dueAt: r.dueAt, dueReason: r.dueReason, step: r.step, cancelled: r.cancelled, sharedWithOwner: r.sharedWithOwner, rejectedByOwner: r.rejectedByOwner, assigneeUserId: r.assigneeUserId, createdBy: r.createdBy, createdAt: r.createdAt, actions, files,
});

@Injectable()
export class TypeOrmProjectRequestRepository extends ProjectRequestRepository {
  constructor(
    @InjectRepository(ProjectRequest) private readonly repo: Repository<ProjectRequest>,
    @InjectRepository(ProjectRequestAction) private readonly actions: Repository<ProjectRequestAction>,
    @InjectRepository(ProjectRequestFile) private readonly files: Repository<ProjectRequestFile>,
  ) {
    super();
  }

  async list(projectId: string): Promise<RequestView[]> {
    return this.assemble(await this.repo.find({ where: { projectId }, order: { seq: 'ASC' } }));
  }

  async find(projectId: string, id: string): Promise<RequestView | null> {
    const found = await this.repo.findOneBy({ id, projectId });
    return found ? (await this.assemble([found]))[0] ?? null : null;
  }

  /** The action logs (oldest first) and the files of the requests, in two reads for all of them. */
  private async assemble(rows: ProjectRequest[]): Promise<RequestView[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const [actions, files] = await Promise.all([this.actions.find({ where: { requestId: In(ids) }, order: { createdAt: 'ASC' } }), this.files.find({ where: { requestId: In(ids) }, order: { createdAt: 'ASC' } })]);
    return rows.map((r) => toView(r, actions.filter((a) => a.requestId === r.id).map(toAction), files.filter((f) => f.requestId === r.id).map(toFile)));
  }

  /** The next number is read under a lock on the project so two requests created together never share one; deleted requests keep theirs. */
  async insert(projectId: string, data: RequestWrite, tx: TransactionContext): Promise<string> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`project_requests:${projectId}`]);
    const rows = (await manager.query('SELECT COALESCE(MAX(seq), 0) + 1 AS next FROM project_requests WHERE project_id = $1', [projectId])) as { next: number }[];
    return (await manager.getRepository(ProjectRequest).save({ projectId, seq: Number(rows[0]?.next ?? 1), ...data })).id;
  }

  async dueForNotices(until: Date): Promise<RequestNoticeTarget[]> {
    const rows = await this.repo.find({ where: { cancelled: false, dueAt: LessThanOrEqual(until) } });
    return rows
      .filter((r) => !r.remindedAt || !r.dueDayNotifiedAt || !r.overdueNotifiedAt)
      .map((r) => ({ id: r.id, projectId: r.projectId, seq: r.seq, title: r.title, origin: r.origin as RequestNoticeTarget['origin'], type: r.type as RequestNoticeTarget['type'], step: r.step, cancelled: r.cancelled, dueAt: r.dueAt, createdBy: r.createdBy, assigneeUserId: r.assigneeUserId, remindedAt: r.remindedAt, dueDayNotifiedAt: r.dueDayNotifiedAt, overdueNotifiedAt: r.overdueNotifiedAt }));
  }

  async markNotice(id: string, notice: keyof RequestNotices): Promise<void> {
    await this.repo.update({ id }, { [notice]: new Date() });
  }

  async update(id: string, patch: RequestPatch, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(ProjectRequest, { id }, patch);
  }

  async updateIfAtStep(id: string, step: number, patch: RequestPatch, tx: TransactionContext): Promise<boolean> {
    const done = await managerOf(tx, this.repo.manager).update(ProjectRequest, { id, step, cancelled: false }, patch);
    return (done.affected ?? 0) > 0;
  }

  async addAction(requestId: string, action: RequestActionWrite, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectRequestAction).save({ requestId, ...action });
  }

  async addFile(requestId: string, file: { fileId: string; name: string; addedBy: string }, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectRequestFile).save({ requestId, ...file });
  }

  async fileOf(requestId: string, entryId: string): Promise<string | null> {
    return (await this.files.findOneBy({ id: entryId, requestId }))?.fileId ?? null;
  }

  async softDelete(id: string, actorId: string, tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.update(ProjectRequest, { id }, { deletedBy: actorId });
    await manager.softDelete(ProjectRequest, id);
  }
}
