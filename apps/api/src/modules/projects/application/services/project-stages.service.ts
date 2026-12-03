import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { projectKeyOf, type MoveStageResultDto, type ProjectStagesDto, type SkipItemInput, type UpsertStageListInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { StageListsService } from '../../../stage-lists/application/services/stage-lists.service';
import { ProjectStageEvidencePort } from '../../domain/contracts/project-stage-evidence.port';
import { ProjectStageRepository } from '../../domain/contracts/project-stage.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectKeyMissingError, ProjectStageExtraLinkError, ProjectStageItemLockedError, ProjectStageItemsLeftError, ProjectStageLastError } from '../../domain/errors/project.errors';
import { buildStages, isMet, itemsLeft } from '../../domain/rules/stage-state';
import type { StageItemRef } from '../../domain/types/project-stage.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';

const KEY = {
  viewSettings: projectKeyOf('psettings', 'tab_stages'),
  viewOverview: projectKeyOf('overview', 'view_stages'),
  tick: projectKeyOf('psettings', 'tick_item'),
  extra: projectKeyOf('psettings', 'stage_extra'),
  skip: projectKeyOf('psettings', 'stage_skip'),
  move: projectKeyOf('overview', 'move_stage'),
};
const LAST_STAGE = 4;

/** The five stages of a project and their lists: marking items complete, skipping them, adding items for this project alone, and moving to the next stage (forward only, once every item is done or skipped). */
@Injectable()
export class ProjectStagesService {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly repo: ProjectStageRepository,
    private readonly lists: StageListsService,
    private readonly evidence: ProjectStageEvidencePort,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly events: EventEmitter2,
  ) {}

  async stages(projectId: string, actorId: string): Promise<ProjectStagesDto> {
    const project = await this.requireProject(projectId);
    const keys = (await this.access.of(actorId, projectId)).keys;
    if (!keys.includes(KEY.viewSettings) && !keys.includes(KEY.viewOverview)) throw new ProjectKeyMissingError();
    return { current: project.stage, stages: await this.build(projectId) };
  }

  async tick(projectId: string, itemId: string, actorId: string): Promise<void> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.tick);
    const item = await this.requireItem(projectId, itemId);
    if (!isMet(item, await this.evidence.of(projectId))) throw new ProjectStageItemLockedError();
    await this.tx.run((tx) => this.repo.tick({ projectId, itemId, actorId }, tx));
  }

  async untick(projectId: string, itemId: string, actorId: string): Promise<void> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.tick);
    await this.requireItem(projectId, itemId);
    await this.tx.run((tx) => this.repo.untick(projectId, itemId, tx));
  }

  async skip(projectId: string, itemId: string, input: SkipItemInput, actorId: string): Promise<void> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.skip);
    const item = await this.requireItem(projectId, itemId);
    await this.tx.run(async (tx) => {
      await this.repo.skip({ projectId, itemId, actorId, reason: input.reason }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.itemSkipped, params: { name: item.name } }, tx);
    });
  }

  async unskip(projectId: string, itemId: string, actorId: string): Promise<void> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.skip);
    const item = await this.requireItem(projectId, itemId);
    await this.tx.run(async (tx) => {
      await this.repo.unskip(projectId, itemId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.itemUnskipped, params: { name: item.name } }, tx);
    });
  }

  async addExtra(projectId: string, input: UpsertStageListInput, actorId: string): Promise<void> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.extra);
    await this.assertLink(input);
    await this.tx.run(async (tx) => {
      await this.repo.addExtra(projectId, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.extraAdded, params: { name: input.name } }, tx);
    });
  }

  async editExtra(projectId: string, itemId: string, input: UpsertStageListInput, actorId: string): Promise<void> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.extra);
    if (!(await this.repo.findExtra(projectId, itemId))) throw new NotFoundError('ProjectStageItem', itemId);
    await this.assertLink(input);
    await this.tx.run(async (tx) => {
      await this.repo.updateExtra(itemId, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.extraChanged, params: { name: input.name } }, tx);
    });
  }

  async removeExtra(projectId: string, itemId: string, actorId: string): Promise<void> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.extra);
    const extra = await this.repo.findExtra(projectId, itemId);
    if (!extra) throw new NotFoundError('ProjectStageItem', itemId);
    await this.tx.run(async (tx) => {
      await this.repo.removeExtra(projectId, itemId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.extraRemoved, params: { name: extra.name } }, tx);
    });
  }

  /** Forward only: refused while an item of the current stage is neither done nor skipped. */
  async move(projectId: string, actorId: string): Promise<MoveStageResultDto> {
    const project = await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.move);
    if (project.stage >= LAST_STAGE) throw new ProjectStageLastError();
    const current = (await this.build(projectId))[project.stage];
    const left = current ? itemsLeft(current) : 0;
    if (left > 0) throw new ProjectStageItemsLeftError(left);
    const next = project.stage + 1;
    await this.tx.run(async (tx) => {
      await this.projects.setStage(projectId, next, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.stageMoved, params: { stage: String(next), skipped: String(current?.skipped ?? 0) } }, tx);
    });
    const event: AuditEvent = { actorId, action: PROJECT_AUDIT.stageMoved, entityType: 'project', entityId: projectId, changes: { from: project.stage, to: next } };
    this.events.emit(AUDIT_EVENT, event);
    return { stage: next, skipped: current?.skipped ?? 0 };
  }

  private async items(projectId: string): Promise<StageItemRef[]> {
    const [base, extras] = await Promise.all([this.lists.list(), this.repo.extras(projectId)]);
    const fromList: StageItemRef[] = base.map((i) => ({ id: i.id, stage: i.stage, name: i.name, extra: false, linkKind: i.linkKind, linkRef: i.linkRef, documentName: i.documentName }));
    const names = await this.lists.documentNames(extras.flatMap((e) => (e.linkKind === 'document' && e.linkRef ? [e.linkRef] : [])));
    const fromExtras: StageItemRef[] = extras.map((e) => ({ id: e.id, stage: e.stage, name: e.name, extra: true, linkKind: e.linkKind, linkRef: e.linkRef, documentName: e.linkRef ? (names.get(e.linkRef) ?? null) : null }));
    return [...fromList, ...fromExtras];
  }

  private async build(projectId: string) {
    const [items, ticked, skips, evidence] = await Promise.all([this.items(projectId), this.repo.ticked(projectId), this.repo.skips(projectId), this.evidence.of(projectId)]);
    return buildStages(items, { ticked, skips, evidence });
  }

  private async requireItem(projectId: string, itemId: string): Promise<StageItemRef> {
    const found = (await this.items(projectId)).find((i) => i.id === itemId);
    if (!found) throw new NotFoundError('ProjectStageItem', itemId);
    return found;
  }

  private async assertLink(input: UpsertStageListInput): Promise<void> {
    if (input.linkKind !== 'document' || !input.linkRef) return;
    if (!(await this.lists.documentNames([input.linkRef])).has(input.linkRef)) throw new ProjectStageExtraLinkError();
  }

  private async requireProject(id: string) {
    const project = await this.projects.find(id);
    if (!project) throw new NotFoundError('Project', id);
    return project;
  }
}
