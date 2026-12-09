import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { TargetContribution, TargetKind, TargetSource, TargetWorkStatus } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectTargetRepository } from '../../domain/contracts/project-target.repository';
import { ProjectTarget, ProjectTargetMeasurement, ProjectTargetWork, ProjectTargetWorkUpdate } from '../../domain/entities/project-target.entities';
import type { TargetMeasurementView, TargetPatch, TargetView, TargetWorkUpdateView, TargetWorkView, TargetWorkWrite, TargetWrite } from '../../domain/types/project-target.types';

const toTarget = (t: ProjectTarget): TargetView => ({ id: t.id, projectId: t.projectId, name: t.name, kind: t.kind as TargetKind, indicator: t.indicator, unit: t.unit, targetValue: t.targetValue, source: t.source as TargetSource, ownerUserId: t.ownerUserId, periodFrom: t.periodFrom, periodTo: t.periodTo, note: t.note, sharedWithOwner: t.sharedWithOwner });
const toWork = (w: ProjectTargetWork): TargetWorkView => ({ id: w.id, targetId: w.targetId, name: w.name, kind: w.kind, ownerUserId: w.ownerUserId, dueOn: w.dueOn, status: w.status as TargetWorkStatus, contribution: w.contribution as TargetContribution, planned: w.planned, achieved: w.achieved, notes: w.notes });
const toMeasurement = (m: ProjectTargetMeasurement): TargetMeasurementView => ({ id: m.id, targetId: m.targetId, measuredOn: m.measuredOn, value: m.value, note: m.note, recordedBy: m.recordedBy });
const toUpdate = (u: ProjectTargetWorkUpdate): TargetWorkUpdateView => ({ id: u.id, workId: u.workId, updatedBy: u.updatedBy, fromValue: u.fromValue, toValue: u.toValue, note: u.note, at: u.createdAt });

@Injectable()
export class TypeOrmProjectTargetRepository extends ProjectTargetRepository {
  constructor(
    @InjectRepository(ProjectTarget) private readonly targets: Repository<ProjectTarget>,
    @InjectRepository(ProjectTargetWork) private readonly works: Repository<ProjectTargetWork>,
    @InjectRepository(ProjectTargetWorkUpdate) private readonly updates: Repository<ProjectTargetWorkUpdate>,
    @InjectRepository(ProjectTargetMeasurement) private readonly measurements: Repository<ProjectTargetMeasurement>,
  ) {
    super();
  }

  async list(projectId: string): Promise<TargetView[]> {
    const rows = await this.targets.find({ where: { projectId }, order: { createdAt: 'ASC' } });
    return rows.map(toTarget).sort((a, b) => Number(b.kind === 'main') - Number(a.kind === 'main'));
  }

  async find(projectId: string, id: string): Promise<TargetView | null> {
    const found = await this.targets.findOneBy({ id, projectId });
    return found ? toTarget(found) : null;
  }

  async insert(projectId: string, input: TargetWrite, tx: TransactionContext): Promise<string> {
    const repo = managerOf(tx, this.targets.manager).getRepository(ProjectTarget);
    return (await repo.save(repo.create({ projectId, ...input }))).id;
  }

  async update(id: string, patch: TargetPatch, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.targets.manager).update(ProjectTarget, { id }, patch);
  }

  async remove(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.targets.manager).delete(ProjectTarget, { id });
  }

  async worksOf(targetIds: string[]): Promise<TargetWorkView[]> {
    if (targetIds.length === 0) return [];
    return (await this.works.find({ where: { targetId: In(targetIds) }, order: { createdAt: 'ASC' } })).map(toWork);
  }

  async findWork(projectId: string, workId: string): Promise<TargetWorkView | null> {
    const found = await this.works.findOne({ where: { id: workId } });
    if (!found || !(await this.targets.existsBy({ id: found.targetId, projectId }))) return null;
    return toWork(found);
  }

  async insertWork(targetId: string, input: TargetWorkWrite, tx: TransactionContext): Promise<string> {
    const repo = managerOf(tx, this.works.manager).getRepository(ProjectTargetWork);
    return (await repo.save(repo.create({ targetId, ...input }))).id;
  }

  async updateWork(id: string, patch: Partial<TargetWorkWrite & { achieved: number }>, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.works.manager).update(ProjectTargetWork, { id }, patch);
  }

  async removeWork(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.works.manager).delete(ProjectTargetWork, { id });
  }

  async addWorkUpdate(entry: Omit<TargetWorkUpdateView, 'id' | 'at'>, tx: TransactionContext): Promise<void> {
    const repo = managerOf(tx, this.updates.manager).getRepository(ProjectTargetWorkUpdate);
    await repo.save(repo.create(entry));
  }

  async workUpdates(workId: string): Promise<TargetWorkUpdateView[]> {
    return (await this.updates.find({ where: { workId }, order: { createdAt: 'DESC' } })).map(toUpdate);
  }

  async measurementsOf(targetIds: string[]): Promise<TargetMeasurementView[]> {
    if (targetIds.length === 0) return [];
    return (await this.measurements.find({ where: { targetId: In(targetIds) }, order: { createdAt: 'ASC' } })).map(toMeasurement);
  }

  async findMeasurement(projectId: string, id: string): Promise<TargetMeasurementView | null> {
    const found = await this.measurements.findOneBy({ id });
    if (!found || !(await this.targets.existsBy({ id: found.targetId, projectId }))) return null;
    return toMeasurement(found);
  }

  async insertMeasurement(entry: Omit<TargetMeasurementView, 'id'>, tx: TransactionContext): Promise<string> {
    const repo = managerOf(tx, this.measurements.manager).getRepository(ProjectTargetMeasurement);
    return (await repo.save(repo.create(entry))).id;
  }

  async removeMeasurement(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.measurements.manager).delete(ProjectTargetMeasurement, { id });
  }
}
