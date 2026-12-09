import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { ReportDefinition } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectSavedReportRepository } from '../../domain/contracts/project-saved-report.repository';
import { ProjectSavedReport } from '../../domain/entities/project-saved-report.entity';
import type { SavedReportView, SavedReportWrite } from '../../domain/types/project-saved-report.types';

const toView = (r: ProjectSavedReport): SavedReportView => ({ id: r.id, projectId: r.projectId, name: r.name, definition: r.definition as unknown as ReportDefinition, shared: r.shared, createdBy: r.createdBy, updatedAt: r.updatedAt });

@Injectable()
export class TypeOrmProjectSavedReportRepository extends ProjectSavedReportRepository {
  constructor(@InjectRepository(ProjectSavedReport) private readonly repo: Repository<ProjectSavedReport>) {
    super();
  }

  async list(projectId: string): Promise<SavedReportView[]> {
    return (await this.repo.find({ where: { projectId }, order: { name: 'ASC' } })).map(toView);
  }

  async find(projectId: string, id: string): Promise<SavedReportView | null> {
    const found = await this.repo.findOneBy({ id, projectId });
    return found ? toView(found) : null;
  }

  async nameTaken(projectId: string, name: string, exceptId: string | null): Promise<boolean> {
    const rows = await this.repo.query('SELECT id FROM project_saved_reports WHERE project_id = $1 AND lower(btrim(name)) = lower(btrim($2)) AND ($3::uuid IS NULL OR id <> $3::uuid) LIMIT 1', [projectId, name, exceptId]);
    return (rows as unknown[]).length > 0;
  }

  async insert(projectId: string, input: SavedReportWrite, createdBy: string, tx: TransactionContext): Promise<string> {
    const repo = managerOf(tx, this.repo.manager).getRepository(ProjectSavedReport);
    return (await repo.save(repo.create({ projectId, createdBy, name: input.name, shared: input.shared, definition: input.definition as unknown as Record<string, unknown> }))).id;
  }

  async update(id: string, input: SavedReportWrite, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(ProjectSavedReport, { id }, { name: input.name, shared: input.shared, definition: input.definition as unknown as QueryDeepPartialEntity<ProjectSavedReport>['definition'] });
  }

  async remove(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).delete(ProjectSavedReport, { id });
  }
}
