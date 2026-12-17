import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, LessThanOrEqual, MoreThanOrEqual, Not, Repository, type FindOptionsWhere } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectRepository, type PlanStateChange } from '../../domain/contracts/project.repository';
import { Project } from '../../domain/entities/project.entity';
import type { ProjectFilter, ProjectView, ProjectWrite } from '../../domain/types/project.types';

const toView = (p: Project): ProjectView => ({ id: p.id, name: p.name, zohoCode: p.zohoCode, managerUserId: p.managerUserId, portfolioId: p.portfolioId, clientId: p.clientId, startDate: p.startDate, endDate: p.endDate, stage: p.stage, planLastLevel: p.planLastLevel === 2 ? 2 : 3, planDateMode: p.planDateMode === 'auto' ? 'auto' : 'manual', planBaselineState: (['proposed', 'submitted', 'approved', 'open'].includes(p.planBaselineState) ? p.planBaselineState : 'none') as ProjectView['planBaselineState'], planBaselineAt: p.planBaselineAt, planBaselineReason: p.planBaselineReason, planDataDate: p.planDataDate, planCalendar: { workDays: p.planWorkDays, holidays: p.planHolidays }, planToneNames: p.planToneNames, hiddenSections: p.hiddenSections, about: p.about });

function startRange(filter: ProjectFilter): FindOptionsWhere<Project>['startDate'] | undefined {
  if (filter.startFrom && filter.startTo) return Between(filter.startFrom, filter.startTo);
  if (filter.startFrom) return MoreThanOrEqual(filter.startFrom);
  return filter.startTo ? LessThanOrEqual(filter.startTo) : undefined;
}

@Injectable()
export class TypeOrmProjectRepository extends ProjectRepository {
  constructor(@InjectRepository(Project) private readonly repo: Repository<Project>) {
    super();
  }

  async list(filter: ProjectFilter): Promise<ProjectView[]> {
    const where: FindOptionsWhere<Project> = {
      ...(filter.ids && { id: In(filter.ids) }),
      ...(filter.portfolioId && { portfolioId: filter.portfolioId }),
      ...(filter.stage !== undefined && { stage: filter.stage }),
      ...(filter.managerId && { managerUserId: filter.managerId }),
      ...(filter.clientId && { clientId: filter.clientId }),
      ...(startRange(filter) && { startDate: startRange(filter) }),
    };
    return (await this.repo.find({ where, order: { createdAt: 'DESC' } })).map(toView);
  }

  async find(id: string): Promise<ProjectView | null> {
    const row = await this.repo.findOneBy({ id });
    return row ? toView(row) : null;
  }

  async codeTaken(code: string, exceptId?: string): Promise<boolean> {
    return this.repo.exists({ where: { zohoCode: code, ...(exceptId && { id: Not(exceptId) }) } });
  }

  async insert(data: ProjectWrite, tx: TransactionContext): Promise<string> {
    const saved = await managerOf(tx, this.repo.manager).save(Object.assign(new Project(), data, { stage: 0 }));
    return saved.id;
  }

  async update(id: string, data: ProjectWrite, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(Project, id, data);
  }

  async setSettings(id: string, data: { planLastLevel: number; hiddenSections: string[] }, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(Project, { id }, data);
  }

  async setAbout(id: string, about: string | null, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(Project, { id }, { about });
  }

  async setPlanDateMode(id: string, mode: 'manual' | 'auto', tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(Project, { id }, { planDateMode: mode });
  }

  async setStartDate(id: string, startDate: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(Project, { id }, { startDate });
  }

  async setPlanToneNames(id: string, names: Record<string, string>, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(Project, { id }, { planToneNames: names });
  }

  async setPlanCalendar(id: string, calendar: ProjectView['planCalendar'], tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(Project, { id }, { planWorkDays: calendar.workDays, planHolidays: calendar.holidays });
  }

  async setPlanState(id: string, data: PlanStateChange, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(Project, { id }, { ...(data.baselineState !== undefined ? { planBaselineState: data.baselineState } : {}), ...(data.baselineAt !== undefined ? { planBaselineAt: data.baselineAt } : {}), ...(data.baselineReason !== undefined ? { planBaselineReason: data.baselineReason } : {}), ...(data.dataDate !== undefined ? { planDataDate: data.dataDate } : {}) });
  }

  async setStage(id: string, stage: number, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(Project, { id }, { stage });
  }

  async softDelete(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).softDelete(Project, id);
  }

  async byClients(clientIds: string[]): Promise<ProjectView[]> {
    return clientIds.length === 0 ? [] : (await this.repo.find({ where: { clientId: In(clientIds) }, order: { name: 'ASC' } })).map(toView);
  }

  async byPortfolios(portfolioIds: string[]): Promise<ProjectView[]> {
    return portfolioIds.length === 0 ? [] : (await this.repo.find({ where: { portfolioId: In(portfolioIds) }, order: { name: 'ASC' } })).map(toView);
  }
}
