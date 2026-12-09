import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectFileRepository, type DeletedFileRow } from '../../domain/contracts/project-file.repository';
import { ProjectDocumentRequired, ProjectFileEntry } from '../../domain/entities/project-file-entry.entity';
import type { FileEntryView, FileEntryWrite } from '../../domain/types/project-file.types';

const toView = (e: ProjectFileEntry): FileEntryView => ({ id: e.id, projectId: e.projectId, docCode: e.docCode, kind: e.kind as 'file' | 'link', fileId: e.fileId, url: e.url, name: e.name, addedBy: e.addedBy, addedAt: e.createdAt });

const toDeleted = (e: ProjectFileEntry): DeletedFileRow => ({ id: e.id, name: e.name, deletedBy: e.deletedBy, deletedAt: e.deletedAt as Date });

@Injectable()
export class TypeOrmProjectFileRepository extends ProjectFileRepository {
  constructor(
    @InjectRepository(ProjectFileEntry) private readonly repo: Repository<ProjectFileEntry>,
    @InjectRepository(ProjectDocumentRequired) private readonly requiredRepo: Repository<ProjectDocumentRequired>,
  ) {
    super();
  }

  async list(projectId: string): Promise<FileEntryView[]> {
    return (await this.repo.find({ where: { projectId }, order: { createdAt: 'ASC' } })).map(toView);
  }

  async find(projectId: string, id: string): Promise<FileEntryView | null> {
    const found = await this.repo.findOneBy({ id, projectId });
    return found ? toView(found) : null;
  }

  async codesWithEntries(projectId: string): Promise<Set<string>> {
    const rows = await this.repo.createQueryBuilder('e').select('DISTINCT e.doc_code', 'code').where('e.project_id = :projectId', { projectId }).getRawMany<{ code: string }>();
    return new Set(rows.map((r) => r.code));
  }

  async insert(projectId: string, data: FileEntryWrite, tx: TransactionContext): Promise<string> {
    return (await managerOf(tx, this.repo.manager).getRepository(ProjectFileEntry).save({ projectId, ...data })).id;
  }

  async requiredOverrides(projectId: string): Promise<Map<string, boolean>> {
    return new Map((await this.requiredRepo.findBy({ projectId })).map((r) => [r.docCode, r.required]));
  }

  async setRequired(projectId: string, docCode: string, required: boolean, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectDocumentRequired).upsert({ projectId, docCode, required }, ['projectId', 'docCode']);
  }

  async softDelete(id: string, actorId: string, tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.update(ProjectFileEntry, { id }, { deletedBy: actorId });
    await manager.softDelete(ProjectFileEntry, id);
  }

  async deleted(projectId: string): Promise<DeletedFileRow[]> {
    const rows = await this.repo.find({ where: { projectId, deletedAt: Not(IsNull()) }, withDeleted: true, order: { deletedAt: 'DESC' } });
    return rows.map(toDeleted);
  }

  async findDeleted(projectId: string, id: string): Promise<DeletedFileRow | null> {
    const row = await this.repo.findOne({ where: { id, projectId, deletedAt: Not(IsNull()) }, withDeleted: true });
    return row ? toDeleted(row) : null;
  }

  async restore(id: string, tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.restore(ProjectFileEntry, id);
    await manager.update(ProjectFileEntry, { id }, { deletedBy: null });
  }
}
