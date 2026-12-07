import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DEFAULT_REPORT_THRESHOLDS, type ReportFiguresDto, type ReportSections, type ReportSettingsDto, type ReportState, type ReportStatus } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectReportRepository } from '../../domain/contracts/project-report.repository';
import { ProjectReport, ProjectReportSettings } from '../../domain/entities/project-report.entities';
import type { ReportPatch, ReportView, ReportWrite } from '../../domain/types/project-report.types';

const toView = (r: ProjectReport): ReportView => ({
  id: r.id, projectId: r.projectId, number: r.number, periodFrom: r.periodFrom, periodTo: r.periodTo, declaredStatus: r.declaredStatus as ReportStatus, summary: r.summary,
  state: r.state as ReportState, sharedWithOwner: r.sharedWithOwner, sections: r.sections as unknown as ReportSections, snapshot: r.snapshot as unknown as ReportFiguresDto | null,
  issuedAt: r.issuedAt, issuedBy: r.issuedBy, correctsReportId: r.correctsReportId,
});

const DEFAULT_SETTINGS: ReportSettingsDto = { frequency: 'weekly', ownerDetail: 'summary', ownerSections: ['changes', 'upcoming'], thresholds: DEFAULT_REPORT_THRESHOLDS };

@Injectable()
export class TypeOrmProjectReportRepository extends ProjectReportRepository {
  constructor(
    @InjectRepository(ProjectReport) private readonly repo: Repository<ProjectReport>,
    @InjectRepository(ProjectReportSettings) private readonly settingsRepo: Repository<ProjectReportSettings>,
  ) {
    super();
  }

  async list(projectId: string): Promise<ReportView[]> {
    return (await this.repo.find({ where: { projectId }, order: { number: 'DESC' } })).map(toView);
  }

  async find(projectId: string, id: string): Promise<ReportView | null> {
    const found = await this.repo.findOneBy({ id, projectId });
    return found ? toView(found) : null;
  }

  async nextNumber(projectId: string): Promise<number> {
    const { max } = (await this.repo.createQueryBuilder('r').select('COALESCE(MAX(r.number), 0)', 'max').where('r.project_id = :projectId', { projectId }).getRawOne<{ max: string }>()) ?? { max: '0' };
    return Number(max) + 1;
  }

  async insert(projectId: string, input: ReportWrite, tx: TransactionContext): Promise<string> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.query('SELECT id FROM projects WHERE id = $1 FOR UPDATE', [projectId]);
    const { max } = (await manager.getRepository(ProjectReport).createQueryBuilder('r').select('COALESCE(MAX(r.number), 0)', 'max').where('r.project_id = :projectId', { projectId }).getRawOne<{ max: string }>()) ?? { max: '0' };
    const repo = manager.getRepository(ProjectReport);
    return (await repo.save(repo.create({ projectId, number: Number(max) + 1, ...input, sections: input.sections as unknown as Record<string, unknown> }))).id;
  }

  async update(id: string, patch: ReportPatch, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(ProjectReport, { id }, patch as unknown as QueryDeepPartialEntity<ProjectReport>);
  }

  async remove(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).delete(ProjectReport, { id });
  }

  async settings(projectId: string): Promise<ReportSettingsDto> {
    const found = await this.settingsRepo.findOneBy({ projectId });
    if (!found) return DEFAULT_SETTINGS;
    return { frequency: found.frequency as ReportSettingsDto['frequency'], ownerDetail: found.ownerDetail as ReportSettingsDto['ownerDetail'], ownerSections: found.ownerSections as ReportSettingsDto['ownerSections'], thresholds: found.thresholds as unknown as ReportSettingsDto['thresholds'] };
  }

  async saveSettings(projectId: string, input: ReportSettingsDto, tx: TransactionContext): Promise<void> {
    const repo = managerOf(tx, this.repo.manager).getRepository(ProjectReportSettings);
    const row = { ...input, ownerDetail: input.ownerDetail, ownerSections: input.ownerSections as string[], thresholds: input.thresholds as unknown as Record<string, number> };
    const found = await repo.findOneBy({ projectId });
    await repo.save(found ? Object.assign(found, row) : repo.create({ projectId, ...row }));
  }
}
