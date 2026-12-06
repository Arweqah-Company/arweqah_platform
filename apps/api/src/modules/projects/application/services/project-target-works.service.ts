import { Injectable } from '@nestjs/common';
import { projectKeyOf, type TargetMeasurementInput, type TargetQuantityInput, type TargetWorkInput, type TargetWorkUpdateDto } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectTargetRepository } from '../../domain/contracts/project-target.repository';
import { ProjectTargetContributionError, ProjectTargetOwnerError, ProjectTargetPlannedError, ProjectTargetSourceError, ProjectTargetUnchangedError } from '../../domain/errors/project.errors';
import { statusAfterQuantity } from '../../domain/rules/target-figures';
import type { TargetView, TargetWorkView } from '../../domain/types/project-target.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';

const key = (action: string) => projectKeyOf('targets', action);
const KEY = { view: key('view'), edit: key('edit'), achieved: key('update_achieved') };

/** A manual target takes indirect works only, a work with an achieved quantity stays direct, and a direct work needs a planned quantity. */
function assertContribution(target: TargetView, input: TargetWorkInput, achieved: number): void {
  const direct = input.contribution === 'direct';
  if (direct && target.source === 'manual') throw new ProjectTargetContributionError('manual_target');
  if (!direct && achieved > 0) throw new ProjectTargetContributionError('has_achieved');
  if (direct && input.planned < 1) throw new ProjectTargetPlannedError();
}

/** The works under a target, their quantity updates, and the measurements of a manually measured target. Adding, editing and deleting a work take the target's `edit` key; moving a quantity or a measurement takes `update_achieved`. */
@Injectable()
export class ProjectTargetWorksService {
  constructor(
    private readonly repo: ProjectTargetRepository,
    private readonly members: ProjectMemberRepository,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
  ) {}

  async addWork(projectId: string, targetId: string, input: TargetWorkInput, actorId: string): Promise<string> {
    await this.access.guard(projectId, actorId, KEY.edit);
    const target = await this.requireTarget(projectId, targetId);
    await this.checkWork(projectId, target, input, null);
    const id = await this.tx.run(async (tx) => {
      const created = await this.repo.insertWork(targetId, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.targetWorkAdded, params: { name: input.name, target: target.name } }, tx);
      return created;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.targetWorkChanged, projectId, { targetId, workId: id, change: 'added' });
    return id;
  }

  async updateWork(projectId: string, workId: string, input: TargetWorkInput, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.edit);
    const work = await this.requireWork(projectId, workId);
    const target = await this.requireTarget(projectId, work.targetId);
    await this.checkWork(projectId, target, input, work);
    await this.tx.run(async (tx) => {
      await this.repo.updateWork(workId, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.targetWorkChanged, params: { name: input.name, target: target.name } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.targetWorkChanged, projectId, { targetId: target.id, workId, change: 'changed' });
  }

  async removeWork(projectId: string, workId: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.edit);
    const work = await this.requireWork(projectId, workId);
    await this.tx.run(async (tx) => {
      await this.repo.removeWork(workId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.targetWorkDeleted, params: { name: work.name } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.targetWorkChanged, projectId, { targetId: work.targetId, workId, change: 'deleted' });
  }

  /** Moves the achieved quantity of a direct work; the target's achieved value follows at once and the change joins the work's update log. */
  async setQuantity(projectId: string, workId: string, input: TargetQuantityInput, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.achieved);
    const work = await this.requireWork(projectId, workId);
    if (work.contribution !== 'direct') throw new ProjectTargetSourceError('quantity');
    if (input.achieved === work.achieved) throw new ProjectTargetUnchangedError();
    await this.tx.run(async (tx) => {
      await this.repo.updateWork(workId, { achieved: input.achieved, status: statusAfterQuantity(work.status, input.achieved) }, tx);
      await this.repo.addWorkUpdate({ workId, updatedBy: actorId, fromValue: work.achieved, toValue: input.achieved, note: input.note }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.targetQuantity, params: { name: work.name, from: String(work.achieved), to: String(input.achieved) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.targetQuantity, projectId, { workId, from: work.achieved, to: input.achieved });
  }

  async updatesOf(projectId: string, workId: string, actorId: string): Promise<TargetWorkUpdateDto[]> {
    await this.access.guard(projectId, actorId, KEY.view);
    await this.requireWork(projectId, workId);
    const rows = await this.repo.workUpdates(workId);
    const names = await this.people.describe(rows.flatMap((r) => (r.updatedBy ? [r.updatedBy] : [])));
    return rows.map((r) => {
      const p = r.updatedBy ? names.get(r.updatedBy) : undefined;
      return { id: r.id, by: p ? { nameAr: p.nameAr, nameEn: p.nameEn } : null, from: r.fromValue, to: r.toValue, note: r.note, at: r.at.toISOString() };
    });
  }

  async addMeasurement(projectId: string, targetId: string, input: TargetMeasurementInput, actorId: string): Promise<string> {
    await this.access.guard(projectId, actorId, KEY.achieved);
    const target = await this.requireTarget(projectId, targetId);
    if (target.source !== 'manual') throw new ProjectTargetSourceError('measurement');
    const id = await this.tx.run(async (tx) => {
      const created = await this.repo.insertMeasurement({ targetId, measuredOn: input.measuredOn, value: input.value, note: input.note, recordedBy: actorId }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.targetMeasured, params: { name: target.name, value: String(input.value) } }, tx);
      return created;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.targetMeasured, projectId, { targetId, measurementId: id });
    return id;
  }

  async removeMeasurement(projectId: string, measurementId: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.achieved);
    const found = await this.repo.findMeasurement(projectId, measurementId);
    if (!found) throw new NotFoundError('ProjectTargetMeasurement', measurementId);
    await this.tx.run((tx) => this.repo.removeMeasurement(measurementId, tx));
    this.auditor.emit(actorId, PROJECT_AUDIT.targetMeasured, projectId, { targetId: found.targetId, measurementId, removed: true });
  }

  /** The rules of a work: an owner from the team, a manual target takes indirect works only, a direct work needs a planned quantity, and a work with an achieved quantity stays direct. */
  private async checkWork(projectId: string, target: TargetView, input: TargetWorkInput, current: TargetWorkView | null): Promise<void> {
    if (input.ownerUserId !== current?.ownerUserId && !(await this.members.findByUser(projectId, input.ownerUserId))) throw new ProjectTargetOwnerError();
    assertContribution(target, input, current?.achieved ?? 0);
  }

  private async requireTarget(projectId: string, id: string): Promise<TargetView> {
    const found = await this.repo.find(projectId, id);
    if (!found) throw new NotFoundError('ProjectTarget', id);
    return found;
  }

  private async requireWork(projectId: string, id: string): Promise<TargetWorkView> {
    const found = await this.repo.findWork(projectId, id);
    if (!found) throw new NotFoundError('ProjectTargetWork', id);
    return found;
  }
}
