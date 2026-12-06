import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository, type FindOptionsWhere } from 'typeorm';
import type { RecordType } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { likeContains } from '../../../../common/infrastructure/sql-like';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectRecordRepository } from '../../domain/contracts/project-record.repository';
import { ProjectRecord } from '../../domain/entities/project-record.entity';
import type { RecordFilter, RecordPatch, RecordView, RecordWrite } from '../../domain/types/project-record.types';

const toView = (r: ProjectRecord): RecordView => ({ id: r.id, projectId: r.projectId, type: r.type as RecordType, title: r.title, ownerUserId: r.ownerUserId, recordedOn: r.recordedOn, status: r.status, severity: r.severity, sharedWithOwner: r.sharedWithOwner, data: r.data, createdAt: r.createdAt });

@Injectable()
export class TypeOrmProjectRecordRepository extends ProjectRecordRepository {
  constructor(@InjectRepository(ProjectRecord) private readonly repo: Repository<ProjectRecord>) {
    super();
  }

  async list(projectId: string, filter: RecordFilter): Promise<RecordView[]> {
    const types = filter.type ? filter.types.filter((t) => t === filter.type) : filter.types;
    if (types.length === 0) return [];
    const base: FindOptionsWhere<ProjectRecord> = { projectId, type: In(types), ...(filter.status && { status: filter.status }), ...(filter.ownerUserId && { ownerUserId: filter.ownerUserId }) };
    const where = filter.search ? { ...base, title: ILike(likeContains(filter.search)) } : base;
    const rows = await this.repo.find({ where, order: { recordedOn: 'DESC', createdAt: 'DESC' } });
    return rows.map(toView);
  }

  async find(projectId: string, id: string): Promise<RecordView | null> {
    const found = await this.repo.findOneBy({ id, projectId });
    return found ? toView(found) : null;
  }

  async insert(projectId: string, input: RecordWrite, tx: TransactionContext): Promise<string> {
    const repo = managerOf(tx, this.repo.manager).getRepository(ProjectRecord);
    return (await repo.save(repo.create({ projectId, ...input }))).id;
  }

  async update(id: string, patch: RecordPatch, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(ProjectRecord, { id }, patch as QueryDeepPartialEntity<ProjectRecord>);
  }

  async remove(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).delete(ProjectRecord, { id });
  }
}
