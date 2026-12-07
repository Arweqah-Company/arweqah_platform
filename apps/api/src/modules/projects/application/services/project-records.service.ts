import { Injectable } from '@nestjs/common';
import { projectKeyOf, RECORD_TYPES, type CloseRiskInput, type OpenActionDto, type PortalDecisionsDto, type PortalRisksDto, type RecordDetailDto, type RecordInput, type RecordListQuery, type RecordRowDto, type RecordsDto, type RecordType } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectRecordRepository } from '../../domain/contracts/project-record.repository';
import { ProjectRecordDeliverableError, ProjectRecordRiskStateError, ProjectRecordTypeError, ProjectTargetOwnerError } from '../../domain/errors/project.errors';
import { planCodes } from '../../domain/rules/deliverable-codes';
import { actionsOf, isLate } from '../../domain/rules/meeting-actions';
import { columnsOf, gradeOfRisk } from '../../domain/rules/record-fields';
import type { RecordView } from '../../domain/types/project-record.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { toRecordDetail, toRecordRow, type RecordNameOf } from '../transformers/project-record.transformer';
import { personNamesOf } from './project-person-names';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectRecordSourcesService } from './project-record-sources.service';
import { ProjectStakeholdersService } from './project-stakeholders.service';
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
    private readonly sources: ProjectRecordSourcesService,
    private readonly stakeholders: ProjectStakeholdersService,
  ) {}

  async list(projectId: string, query: RecordListQuery, actorId: string): Promise<RecordsDto> {
    await this.access.guard(projectId, actorId, VIEW);
    const types = await this.readableTypes(projectId, actorId);
    const today = todayInRiyadh();
    const stored = types.filter(isStored);
    const rows = !query.type || isStored(query.type) ? await this.repo.list(projectId, { types: stored, type: query.type as RecordType | undefined, ownerUserId: query.owner, search: query.search }) : [];
    const nameOf = await this.namesOf(rows.map((r) => r.ownerUserId));
    const extra = await this.extraRows(projectId, { types, query }, nameOf);
    const shown = [...rows.map((r) => toRecordRow(r, nameOf, today)), ...extra].filter((r) => !query.status || r.status === query.status);
    return { rows: shown.sort((a, b) => b.recordedOn.localeCompare(a.recordedOn)), openActions: types.includes('meet') ? await this.openActions(projectId, today) : [], types };
  }

  /** The rows that are not in the records table (people of the owner party, change requests), narrowed by the same search, owner and kind. */
  private async extraRows(projectId: string, ask: { types: RecordType[]; query: RecordListQuery }, nameOf: RecordNameOf): Promise<RecordRowDto[]> {
    const { types, query } = ask;
    const wants = (t: RecordType) => types.includes(t) && (!query.type || query.type === t);
    const found = [...(wants('stake') ? await this.sources.stakeRows(projectId) : []), ...(wants('chg') ? (await this.sources.changeRows(projectId, nameOf)).rows : [])];
    const term = (query.search ?? '').toLowerCase();
    return found.filter((r) => (!term || r.title.toLowerCase().includes(term)) && (!query.owner || r.ownerUserId === query.owner));
  }

  /** The actions of every meeting that are not done, earliest due day first. */
  private async openActions(projectId: string, today: string): Promise<OpenActionDto[]> {
    const meetings = await this.repo.list(projectId, { types: ['meet'] });
    const nameOf = await this.namesOf(meetings.flatMap((m) => actionsOf(m.data).map((a) => a.ownerUserId)));
    const rows = meetings.flatMap((m) => actionsOf(m.data).flatMap((a, index) => (a.done ? [] : [{ recordId: m.id, meeting: m.title, index, title: a.title, owner: nameOf(a.ownerUserId), dueOn: a.dueOn, late: isLate(a, today) }])));
    return rows.sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999'));
  }

  async get(projectId: string, id: string, actorId: string): Promise<RecordDetailDto> {
    await this.access.guard(projectId, actorId, VIEW);
    const record = await this.repo.find(projectId, id);
    if (!record) return this.sourceDetail(projectId, id, actorId);
    await this.access.assertKey(actorId, projectId, keyOfType(record.type, 'view'));
    return this.detail(projectId, record);
  }

  /** A person of the owner party or a change request: its kind's view key decides. */
  private async sourceDetail(projectId: string, id: string, actorId: string): Promise<RecordDetailDto> {
    const found = await this.sources.detail(projectId, id, await this.namesOf([]));
    if (!found) throw new NotFoundError('ProjectRecord', id);
    await this.access.assertKey(actorId, projectId, keyOfType(found.type, 'view'));
    return found;
  }

  async create(projectId: string, input: RecordInput, actorId: string): Promise<RecordDetailDto> {
    await this.access.guard(projectId, actorId, keyOfType(input.type, 'create'));
    if (input.type === 'stake') return this.stakeDetail(projectId, (await this.stakeholders.add(projectId, { name: input.title, email: input.email, phone: input.phone }, actorId)).id, actorId);
    if ((input.type === 'risk' || input.type === 'dec') && input.sharedWithOwner) await this.access.assertKey(actorId, projectId, SHARE);
    await this.checkRefs(projectId, input);
    const id = await this.tx.run(async (tx) => {
      const created = await this.repo.insert(projectId, { type: input.type, ownerUserId: input.ownerUserId, recordedOn: input.recordedOn ?? todayInRiyadh(), createdBy: actorId, ...columnsOf(input, [], stamp(actorId)) }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.recordAdded, params: { title: input.title, type: input.type } }, tx);
      return created;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.recordAdded, projectId, { recordId: id, type: input.type });
    return this.detail(projectId, await this.require(projectId, id));
  }

  async update(projectId: string, id: string, input: RecordInput, actorId: string): Promise<RecordDetailDto> {
    if (input.type === 'stake') return this.updateStake(projectId, id, input, actorId);
    const record = await this.require(projectId, id);
    await this.access.guard(projectId, actorId, keyOfType(record.type, 'edit'));
    if (record.type !== input.type) throw new ProjectRecordTypeError();
    if ((input.type === 'risk' || input.type === 'dec') && input.sharedWithOwner !== record.sharedWithOwner) await this.access.assertKey(actorId, projectId, SHARE);
    await this.checkRefs(projectId, input, record);
    const columns = columnsOf(input, actionsOf(record.data), stamp(actorId));
    await this.tx.run(async (tx) => {
      const keep = record.type === 'risk' ? { status: record.status, data: { ...columns.data, ...closureOf(record) } } : record.type === 'dec' ? { data: { ...columns.data, ownerReply: record.data.ownerReply ?? null } } : {};
      await this.repo.update(id, { ...columns, ownerUserId: input.ownerUserId, recordedOn: input.recordedOn ?? record.recordedOn, ...keep }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.recordChanged, params: { title: input.title, type: input.type } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.recordChanged, projectId, { recordId: id, type: input.type });
    return this.detail(projectId, await this.require(projectId, id));
  }

  async remove(projectId: string, id: string, actorId: string): Promise<void> {
    if (!(await this.repo.find(projectId, id))) return this.removeStake(projectId, id, actorId);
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

  /** The open risks the team switched «shows to the owner party» on, for the portal (the section's sharing is checked by the caller): what, how serious, which category; nothing else. */
  async sharedRisks(projectId: string): Promise<PortalRisksDto['rows']> {
    const risks = await this.repo.list(projectId, { types: ['risk'] });
    return risks.filter((r) => r.sharedWithOwner && r.status === 'open').map((r) => ({ id: r.id, title: r.title, severity: r.severity ?? 0, grade: gradeOfRisk(r.data), category: String(r.data.category ?? '') }));
  }

  /** The decisions the team asked the owner party to answer, for the portal: the title, the details and the reply once given. */
  async sharedDecisions(projectId: string): Promise<PortalDecisionsDto['rows']> {
    const decisions = await this.repo.list(projectId, { types: ['dec'] });
    return decisions.filter((r) => r.sharedWithOwner).map((r) => {
      const reply = r.data.ownerReply as PortalDecisionsDto['rows'][number]['reply'] | undefined;
      return { id: r.id, title: r.title, details: String(r.data.details ?? ''), recordedOn: r.recordedOn, reply: reply ?? null };
    });
  }

  /** Marks one action of a meeting as done (needs the meeting's edit key). */
  async completeAction(projectId: string, id: string, index: number, actorId: string): Promise<RecordDetailDto> {
    await this.access.guard(projectId, actorId, keyOfType('meet', 'edit'));
    const record = await this.require(projectId, id);
    const actions = actionsOf(record.data);
    if (record.type !== 'meet' || !actions[index]) throw new NotFoundError('MeetingAction', String(index));
    const next = actions.map((a, i) => (i === index && !a.done ? { ...a, done: true, ...stamp(actorId) } : a));
    await this.tx.run(async (tx) => {
      await this.repo.update(id, { data: { ...record.data, actions: next } }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.recordChanged, params: { title: record.title, type: 'meet' } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.recordChanged, projectId, { recordId: id, type: 'meet', action: 'complete' });
    return this.detail(projectId, await this.require(projectId, id));
  }

  private async stakeDetail(projectId: string, id: string, actorId: string): Promise<RecordDetailDto> {
    return this.sourceDetail(projectId, id, actorId);
  }

  private async updateStake(projectId: string, id: string, input: Extract<RecordInput, { type: 'stake' }>, actorId: string): Promise<RecordDetailDto> {
    await this.access.guard(projectId, actorId, keyOfType('stake', 'edit'));
    await this.stakeholders.change(projectId, id, { name: input.title, email: input.email, phone: input.phone }, actorId);
    return this.stakeDetail(projectId, id, actorId);
  }

  private async removeStake(projectId: string, id: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, keyOfType('stake', 'delete'));
    await this.stakeholders.drop(projectId, id, actorId);
  }

  private async readableTypes(projectId: string, actorId: string): Promise<RecordType[]> {
    const { keys } = await this.access.of(actorId, projectId);
    return RECORD_TYPES.filter((t) => keys.includes(keyOfType(t, 'view')));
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
    return toRecordDetail(record, nameOf, { deliverable: await this.deliverableOf(projectId, record), today: todayInRiyadh() });
  }

  private async deliverableOf(projectId: string, record: RecordView): Promise<{ code: string; name: string } | null> {
    const id = record.type === 'corr' ? (record.data.deliverableId as string | null) : null;
    if (!id) return null;
    const items = await this.plan.list(projectId);
    const item = items.find((i) => i.id === id);
    return item ? { code: planCodes(items).get(id) ?? '', name: item.name } : null;
  }

  private namesOf(ids: Array<string | null>): Promise<RecordNameOf> {
    return personNamesOf(this.people, ids);
  }
}

const isStored = (type: RecordType): boolean => type !== 'stake' && type !== 'chg';
const stamp = (actorId: string) => ({ actorId, now: new Date().toISOString(), doneAt: new Date().toISOString(), doneBy: actorId });

/** A risk's closing fields, kept when its other fields are edited. */
function closureOf(record: RecordView): Record<string, unknown> {
  const { outcome = null, closedAt = null, closedBy = null } = record.data;
  return record.status === 'closed' ? { outcome, closedAt, closedBy } : {};
}
