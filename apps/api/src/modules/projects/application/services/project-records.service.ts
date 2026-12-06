import { Injectable } from '@nestjs/common';
import { projectKeyOf, WRITABLE_RECORD_TYPES, type CloseRiskInput, type RecordDetailDto, type RecordInput, type RecordListQuery, type RecordsDto, type RecordType } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectRecordRepository } from '../../domain/contracts/project-record.repository';
import { ProjectRecordDeliverableError, ProjectRecordRiskStateError, ProjectRecordTypeError, ProjectTargetOwnerError } from '../../domain/errors/project.errors';
import { planCodes } from '../../domain/rules/deliverable-codes';
import { columnsOf } from '../../domain/rules/record-fields';
import type { RecordView } from '../../domain/types/project-record.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { toRecordDetail, toRecordRow, type RecordNameOf } from '../transformers/project-record.transformer';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';

const key = (action: string) => projectKeyOf('records', action);
const keyOfType = (type: RecordType, action: 'view' | 'create' | 'edit' | 'delete') => key(`${type}_${action}`);
const VIEW = key('view');
const SHARE = key('share');

/** The records tab of a project: one list of every kind the caller's team role may read, and the add / edit / delete of each kind by its own keys. Every method starts with `ProjectAccessService.guard`. */
@Injectable()
export class ProjectRecordsService {
  constructor(
    private readonly repo: ProjectRecordRepository,
    private readonly members: ProjectMemberRepository,
    private readonly plan: ProjectPlanRepository,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
  ) {}

  async list(projectId: string, query: RecordListQuery, actorId: string): Promise<RecordsDto> {
    await this.access.guard(projectId, actorId, VIEW);
    const types = await this.readableTypes(projectId, actorId);
    const rows = await this.repo.list(projectId, { types, type: query.type, status: query.status, ownerUserId: query.owner, search: query.search });
    const nameOf = await this.namesOf(rows.map((r) => r.ownerUserId));
    return { rows: rows.map((r) => toRecordRow(r, nameOf)), types };
  }

  async get(projectId: string, id: string, actorId: string): Promise<RecordDetailDto> {
    await this.access.guard(projectId, actorId, VIEW);
    const record = await this.require(projectId, id);
    await this.access.assertKey(actorId, projectId, keyOfType(record.type, 'view'));
    return this.detail(projectId, record);
  }

  async create(projectId: string, input: RecordInput, actorId: string): Promise<RecordDetailDto> {
    await this.access.guard(projectId, actorId, keyOfType(input.type, 'create'));
    if (input.type === 'risk' && input.sharedWithOwner) await this.access.assertKey(actorId, projectId, SHARE);
    await this.checkRefs(projectId, input);
    const id = await this.tx.run(async (tx) => {
      const created = await this.repo.insert(projectId, { type: input.type, ownerUserId: input.ownerUserId, recordedOn: input.recordedOn ?? todayInRiyadh(), createdBy: actorId, ...columnsOf(input) }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.recordAdded, params: { title: input.title, type: input.type } }, tx);
      return created;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.recordAdded, projectId, { recordId: id, type: input.type });
    return this.detail(projectId, await this.require(projectId, id));
  }

  async update(projectId: string, id: string, input: RecordInput, actorId: string): Promise<RecordDetailDto> {
    const record = await this.require(projectId, id);
    await this.access.guard(projectId, actorId, keyOfType(record.type, 'edit'));
    if (record.type !== input.type) throw new ProjectRecordTypeError();
    if (input.type === 'risk' && input.sharedWithOwner !== record.sharedWithOwner) await this.access.assertKey(actorId, projectId, SHARE);
    await this.checkRefs(projectId, input, record);
    const columns = columnsOf(input);
    await this.tx.run(async (tx) => {
      const keep = record.type === 'risk' ? { status: record.status, data: { ...columns.data, ...closureOf(record) } } : {};
      await this.repo.update(id, { ...columns, ownerUserId: input.ownerUserId, recordedOn: input.recordedOn ?? record.recordedOn, ...keep }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.recordChanged, params: { title: input.title, type: input.type } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.recordChanged, projectId, { recordId: id, type: input.type });
    return this.detail(projectId, await this.require(projectId, id));
  }

  async remove(projectId: string, id: string, actorId: string): Promise<void> {
    const record = await this.require(projectId, id);
    await this.access.guard(projectId, actorId, keyOfType(record.type, 'delete'));
    await this.tx.run(async (tx) => {
      await this.repo.remove(id, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.recordDeleted, params: { title: record.title, type: record.type } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.recordDeleted, projectId, { recordId: id, type: record.type });
  }

  /** Closes a risk with what was done about it (or why it is no longer a risk). */
  async closeRisk(projectId: string, id: string, input: CloseRiskInput, actorId: string): Promise<RecordDetailDto> {
    const record = await this.requireRisk(projectId, id, actorId);
    if (record.status === 'closed') throw new ProjectRecordRiskStateError('already_closed');
    await this.tx.run(async (tx) => {
      await this.repo.update(id, { status: 'closed', data: { ...record.data, outcome: input.outcome, closedAt: new Date().toISOString(), closedBy: actorId } }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.recordRiskClosed, params: { title: record.title } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.recordRiskClosed, projectId, { recordId: id });
    return this.detail(projectId, await this.require(projectId, id));
  }

  async reopenRisk(projectId: string, id: string, actorId: string): Promise<RecordDetailDto> {
    const record = await this.requireRisk(projectId, id, actorId);
    if (record.status !== 'closed') throw new ProjectRecordRiskStateError('not_closed');
    await this.tx.run(async (tx) => {
      await this.repo.update(id, { status: 'open', data: { ...record.data, outcome: null, closedAt: null, closedBy: null } }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.recordRiskReopened, params: { title: record.title } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.recordRiskReopened, projectId, { recordId: id });
    return this.detail(projectId, await this.require(projectId, id));
  }

  private async requireRisk(projectId: string, id: string, actorId: string): Promise<RecordView> {
    const record = await this.require(projectId, id);
    await this.access.guard(projectId, actorId, keyOfType('risk', 'edit'));
    if (record.type !== 'risk') throw new ProjectRecordRiskStateError('not_risk');
    return record;
  }

  private async readableTypes(projectId: string, actorId: string): Promise<RecordType[]> {
    const { keys } = await this.access.of(actorId, projectId);
    return WRITABLE_RECORD_TYPES.filter((t) => keys.includes(keyOfType(t, 'view')));
  }

  private async require(projectId: string, id: string): Promise<RecordView> {
    const found = await this.repo.find(projectId, id);
    if (!found) throw new NotFoundError('ProjectRecord', id);
    return found;
  }

  private async checkRefs(projectId: string, input: RecordInput, current?: RecordView): Promise<void> {
    if (input.ownerUserId && input.ownerUserId !== current?.ownerUserId && !(await this.members.findByUser(projectId, input.ownerUserId))) throw new ProjectTargetOwnerError();
    if (input.type === 'corr' && input.deliverableId && !(await this.plan.find(projectId, input.deliverableId))) throw new ProjectRecordDeliverableError();
  }

  private async detail(projectId: string, record: RecordView): Promise<RecordDetailDto> {
    const nameOf = await this.namesOf([record.ownerUserId]);
    return toRecordDetail(record, nameOf, await this.deliverableOf(projectId, record));
  }

  private async deliverableOf(projectId: string, record: RecordView): Promise<{ code: string; name: string } | null> {
    const id = record.type === 'corr' ? (record.data.deliverableId as string | null) : null;
    if (!id) return null;
    const items = await this.plan.list(projectId);
    const item = items.find((i) => i.id === id);
    return item ? { code: planCodes(items).get(id) ?? '', name: item.name } : null;
  }

  private async namesOf(ids: Array<string | null>): Promise<RecordNameOf> {
    const found = await this.people.describe([...new Set(ids.filter((v): v is string => !!v))]);
    return (userId) => {
      const p = userId ? found.get(userId) : undefined;
      return p ? { nameAr: p.nameAr, nameEn: p.nameEn } : null;
    };
  }
}

/** A risk's closing fields, kept when its other fields are edited. */
function closureOf(record: RecordView): Record<string, unknown> {
  const { outcome = null, closedAt = null, closedBy = null } = record.data;
  return record.status === 'closed' ? { outcome, closedAt, closedBy } : {};
}
