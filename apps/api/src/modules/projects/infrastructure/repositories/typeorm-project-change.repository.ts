import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { ChangeStatus } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectChangeRepository } from '../../domain/contracts/project-change.repository';
import { ProjectChangeRequest, ProjectChangeRequestDeliverable } from '../../domain/entities/project-change-request.entities';
import type { ChangePatch, ChangeView, ChangeWrite } from '../../domain/types/project-change.types';

const toView = (r: ProjectChangeRequest, ids: string[]): ChangeView => ({ id: r.id, projectId: r.projectId, seq: r.seq, title: r.title, requestedOn: r.requestedOn, valueImpact: Number(r.valueImpact), durationImpact: r.durationImpact, assessment: r.assessment, description: r.description, status: r.status as ChangeStatus, deliverableIds: ids, createdBy: r.createdBy, decidedAt: r.decidedAt, addendumFileId: r.addendumFileId });
const toColumns = (p: ChangePatch) => ({ ...p, valueImpact: p.valueImpact === undefined ? undefined : String(p.valueImpact) });

@Injectable()
export class TypeOrmProjectChangeRepository extends ProjectChangeRepository {
  constructor(
    @InjectRepository(ProjectChangeRequest) private readonly repo: Repository<ProjectChangeRequest>,
    @InjectRepository(ProjectChangeRequestDeliverable) private readonly links: Repository<ProjectChangeRequestDeliverable>,
  ) {
    super();
  }

  async list(projectId: string): Promise<ChangeView[]> {
    return this.assemble(await this.repo.find({ where: { projectId }, order: { seq: 'ASC' } }));
  }

  async find(projectId: string, id: string): Promise<ChangeView | null> {
    const found = await this.repo.findOneBy({ id, projectId });
    return found ? ((await this.assemble([found]))[0] ?? null) : null;
  }

  private async assemble(rows: ProjectChangeRequest[]): Promise<ChangeView[]> {
    if (rows.length === 0) return [];
    const links = await this.links.find({ where: { changeRequestId: In(rows.map((r) => r.id)) } });
    return rows.map((r) => toView(r, links.filter((l) => l.changeRequestId === r.id).map((l) => l.deliverableId)));
  }

  /** The next number is read under a lock on the project so two requests made together never share one. */
  async insert(projectId: string, data: ChangeWrite, deliverableIds: string[], tx: TransactionContext): Promise<string> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`project_change_requests:${projectId}`]);
    const rows = (await manager.query('SELECT COALESCE(MAX(seq), 0) + 1 AS next FROM project_change_requests WHERE project_id = $1', [projectId])) as { next: number }[];
    const saved = await manager.getRepository(ProjectChangeRequest).save({ projectId, seq: Number(rows[0]?.next ?? 1), ...toColumns(data), valueImpact: String(data.valueImpact) });
    await this.setLinks(saved.id, deliverableIds, tx);
    return saved.id;
  }

  async update(id: string, patch: ChangePatch, deliverableIds: string[] | null, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(ProjectChangeRequest, { id }, toColumns(patch));
    if (deliverableIds) await this.setLinks(id, deliverableIds, tx);
  }

  async updateIfStatus(id: string, status: ChangeStatus, patch: ChangePatch, tx: TransactionContext): Promise<boolean> {
    const done = await managerOf(tx, this.repo.manager).update(ProjectChangeRequest, { id, status }, toColumns(patch));
    return (done.affected ?? 0) > 0;
  }

  async remove(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).delete(ProjectChangeRequest, { id });
  }

  private async setLinks(id: string, deliverableIds: string[], tx: TransactionContext): Promise<void> {
    const repo = managerOf(tx, this.repo.manager).getRepository(ProjectChangeRequestDeliverable);
    await repo.delete({ changeRequestId: id });
    if (deliverableIds.length) await repo.insert(deliverableIds.map((deliverableId) => ({ changeRequestId: id, deliverableId })));
  }
}
