import { Injectable } from '@nestjs/common';
import { projectKeyOf, type TargetDetailDto, type TargetInput, type TargetListQuery, type TargetRowDto, type TargetsDto, type TargetUpdateInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectTargetRepository } from '../../domain/contracts/project-target.repository';
import { ProjectTargetOwnerError } from '../../domain/errors/project.errors';
import type { TargetView } from '../../domain/types/project-target.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { toDetailDto, toRowDto, type NameOf } from '../transformers/project-target.transformer';
import { personNamesOf } from './project-person-names';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectValueChangesService } from './project-value-changes.service';

const key = (action: string) => projectKeyOf('targets', action);
const KEY = { view: key('view'), create: key('create'), edit: key('edit'), remove: key('delete') };
const matches = (t: TargetView, search: string) => [t.name, t.indicator, t.unit].some((v) => v.toLowerCase().includes(search.toLowerCase()));
const distinct = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, 'ar'));

/** The targets tab of a project: a target, its achieved value and its works. Every method starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role holds the key, else 403). */
@Injectable()
export class ProjectTargetsService {
  constructor(
    private readonly repo: ProjectTargetRepository,
    private readonly members: ProjectMemberRepository,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
    private readonly values: ProjectValueChangesService,
  ) {}

  async list(projectId: string, query: TargetListQuery, actorId: string): Promise<TargetsDto> {
    await this.access.guard(projectId, actorId, KEY.view);
    const all = await this.repo.list(projectId);
    const ids = all.map((t) => t.id);
    const [works, measurements] = await Promise.all([this.repo.worksOf(ids), this.repo.measurementsOf(ids)]);
    const nameOf = await this.namesOf(all.map((t) => t.ownerUserId));
    const shown = all.filter((t) => (!query.kind || t.kind === query.kind) && (!query.owner || t.ownerUserId === query.owner) && (!query.search || matches(t, query.search)));
    const rows = shown.map((t) => toRowDto(t, works.filter((w) => w.targetId === t.id), measurements.filter((m) => m.targetId === t.id), nameOf)).filter((r) => !query.reached || (query.reached === 'yes') === (r.achieved >= r.targetValue));
    return { rows, units: distinct(all.map((t) => t.unit)), indicators: distinct(all.map((t) => t.indicator)) };
  }

  /** The targets as the owner party reads them (the section's sharing is checked by the caller): the figures only, never the owner, the note or the works. */
  async presentForOwner(projectId: string): Promise<TargetRowDto[]> {
    const all = await this.repo.list(projectId);
    const ids = all.map((t) => t.id);
    const [works, measurements] = await Promise.all([this.repo.worksOf(ids), this.repo.measurementsOf(ids)]);
    return all.filter((t) => t.sharedWithOwner).map((t) => toRowDto(t, works.filter((w) => w.targetId === t.id), measurements.filter((m) => m.targetId === t.id), () => null));
  }

  async get(projectId: string, id: string, actorId: string): Promise<TargetDetailDto> {
    await this.access.guard(projectId, actorId, KEY.view);
    return this.detail(projectId, id);
  }

  async create(projectId: string, input: TargetInput, actorId: string): Promise<TargetDetailDto> {
    await this.access.guard(projectId, actorId, KEY.create);
    await this.assertOwner(projectId, input.ownerUserId);
    const id = await this.tx.run(async (tx) => {
      const created = await this.repo.insert(projectId, { ...input, createdBy: actorId }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.targetAdded, params: { name: input.name } }, tx);
      return created;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.targetAdded, projectId, { targetId: id });
    return this.detail(projectId, id);
  }

  async update(projectId: string, id: string, input: TargetUpdateInput, actorId: string): Promise<TargetDetailDto> {
    await this.access.guard(projectId, actorId, KEY.edit);
    const target = await this.require(projectId, id);
    if (input.ownerUserId !== target.ownerUserId) await this.assertOwner(projectId, input.ownerUserId);
    const { reason, ...fields } = input;
    await this.tx.run(async (tx) => {
      await this.values.record({ projectId, actorId }, [{ kind: 'target_value', recordId: id, recordName: target.name, before: String(target.targetValue), after: String(fields.targetValue) }], reason, tx);
      await this.repo.update(id, fields, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.targetChanged, params: { name: input.name, from: String(target.targetValue), to: String(input.targetValue) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.targetChanged, projectId, { targetId: id, targetValue: { from: target.targetValue, to: input.targetValue } });
    return this.detail(projectId, id);
  }

  async remove(projectId: string, id: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.remove);
    const target = await this.require(projectId, id);
    await this.tx.run(async (tx) => {
      await this.repo.remove(id, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.targetDeleted, params: { name: target.name } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.targetDeleted, projectId, { targetId: id });
  }

  private async require(projectId: string, id: string): Promise<TargetView> {
    const found = await this.repo.find(projectId, id);
    if (!found) throw new NotFoundError('ProjectTarget', id);
    return found;
  }

  private async detail(projectId: string, id: string): Promise<TargetDetailDto> {
    const target = await this.require(projectId, id);
    const [works, measurements] = await Promise.all([this.repo.worksOf([id]), this.repo.measurementsOf([id])]);
    const nameOf = await this.namesOf([target.ownerUserId, ...works.map((w) => w.ownerUserId), ...measurements.map((m) => m.recordedBy)]);
    return toDetailDto(target, { works, measurements }, nameOf, todayInRiyadh());
  }

  private async assertOwner(projectId: string, ownerUserId: string | null): Promise<void> {
    if (ownerUserId && !(await this.members.findByUser(projectId, ownerUserId))) throw new ProjectTargetOwnerError();
  }

  private namesOf(ids: Array<string | null>): Promise<NameOf> {
    return personNamesOf(this.people, ids);
  }
}
