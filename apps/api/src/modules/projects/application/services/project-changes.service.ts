import { Injectable } from '@nestjs/common';
import { projectKeyOf, type ChangeItemInput, type ChangeStatus, type CreateChangeInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { ProjectChangeRepository } from '../../domain/contracts/project-change.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectChangeDeliverableError, ProjectChangeExecutedError, ProjectChangeItemRecordError, ProjectChangeStateError, ProjectNoContractError } from '../../domain/errors/project.errors';
import { ProjectPaymentRepository } from '../../domain/contracts/project-payment.repository';
import { ProjectTargetRepository } from '../../domain/contracts/project-target.repository';
import { ProjectValueChangeRepository } from '../../domain/contracts/project-value-change.repository';
import { noneExecuted } from '../../domain/rules/value-changes';
import { allows, CHANGE_ALLOWS } from '../../domain/rules/contract-figures';
import type { ChangeView } from '../../domain/types/project-change.types';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';

const key = (action: string) => projectKeyOf('payments', action);
const KEY = { create: key('chg_create'), send: key('chg_send'), approve: key('chg_approve'), reject: key('chg_reject'), remove: key('chg_delete'), cancel: key('chg_cancel'), addendum: key('chg_addendum') };
type Action = keyof typeof CHANGE_ALLOWS;

/** The change requests of the contract: a draft is edited, sent for approval and then approved or rejected; an approved one moves the current contract value. Every method starts with `ProjectAccessService.guard`. */
@Injectable()
export class ProjectChangesService {
  constructor(
    private readonly repo: ProjectChangeRepository,
    private readonly plan: ProjectPlanRepository,
    private readonly contracts: ProjectContractRepository,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
    private readonly items: ProjectValueChangeRepository,
    private readonly payments: ProjectPaymentRepository,
    private readonly targets: ProjectTargetRepository,
  ) {}

  async create(projectId: string, input: CreateChangeInput, actorId: string): Promise<string> {
    await this.access.guard(projectId, actorId, KEY.create);
    if (input.send) await this.access.assertKey(actorId, projectId, KEY.send);
    if (!(await this.contracts.byProjects([projectId])).has(projectId)) throw new ProjectNoContractError();
    await this.checkDeliverables(projectId, input.deliverableIds);
    await this.checkItems(projectId, input.items);
    const { deliverableIds, send, items, ...fields } = input;
    const id = await this.tx.run(async (tx) => {
      const made = await this.repo.insert(projectId, { ...fields, status: send ? 'sent' : 'draft', createdBy: actorId }, deliverableIds, tx);
      await this.items.replaceItems(made, items, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: send ? PROJECT_LOG.changeSent : PROJECT_LOG.changeCreated, params: { title: input.title } }, tx);
      return made;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.changeCreated, projectId, { changeId: id, sent: send });
    return id;
  }

  async update(projectId: string, id: string, input: CreateChangeInput, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.create);
    const change = await this.open(projectId, id, 'edit');
    if (input.send) await this.access.assertKey(actorId, projectId, KEY.send);
    await this.checkDeliverables(projectId, input.deliverableIds);
    await this.checkItems(projectId, input.items);
    const { deliverableIds, send, items, ...fields } = input;
    await this.tx.run(async (tx) => {
      await this.repo.update(id, { ...fields, status: send ? 'sent' : 'draft' }, deliverableIds, tx);
      await this.items.replaceItems(id, items, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: send ? PROJECT_LOG.changeSent : PROJECT_LOG.changeCreated, params: { title: change.title } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.changeChanged, projectId, { changeId: id, sent: send });
  }

  send(projectId: string, id: string, actorId: string): Promise<void> {
    return this.move({ projectId, id, actorId }, { action: 'send', key: KEY.send, to: 'sent', log: PROJECT_LOG.changeSent });
  }

  approve(projectId: string, id: string, actorId: string): Promise<void> {
    return this.move({ projectId, id, actorId }, { action: 'approve', key: KEY.approve, to: 'approved', log: PROJECT_LOG.changeApproved });
  }

  reject(projectId: string, id: string, actorId: string): Promise<void> {
    return this.move({ projectId, id, actorId }, { action: 'reject', key: KEY.reject, to: 'rejected', log: PROJECT_LOG.changeRejected });
  }

  /** Cancels a request that has no executed item (decision 723); one with an executed item stays. */
  async cancel(projectId: string, id: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.cancel);
    const change = await this.open(projectId, id, 'cancel');
    if (!noneExecuted(await this.items.itemsOf([id]))) throw new ProjectChangeExecutedError();
    await this.tx.run(async (tx) => {
      await this.repo.update(id, { status: 'cancelled' }, null, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.changeCancelled, params: { title: change.title } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.changeChanged, projectId, { changeId: id, status: 'cancelled' });
  }

  /** Attaches the signed addendum, or removes it (null). Never needed to execute an item: without it the request only carries the «no signed addendum» mark. */
  async setAddendum(projectId: string, id: string, fileId: string | null, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.addendum);
    await this.open(projectId, id, 'addendum');
    await this.tx.run((tx) => this.repo.update(id, { addendumFileId: fileId }, null, tx));
    this.auditor.emit(actorId, PROJECT_AUDIT.changeChanged, projectId, { changeId: id, addendum: fileId !== null });
  }

  async remove(projectId: string, id: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.remove);
    const change = await this.open(projectId, id, 'delete');
    await this.tx.run(async (tx) => {
      await this.repo.remove(id, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.changeDeleted, params: { title: change.title } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.changeDeleted, projectId, { changeId: id });
  }

  /** One step of the request's life: the key of the step, the status it ends in, and its log line. */
  private async move(ref: { projectId: string; id: string; actorId: string }, step: { action: Action; key: string; to: ChangeStatus; log: string }): Promise<void> {
    await this.access.guard(ref.projectId, ref.actorId, step.key);
    const change = await this.open(ref.projectId, ref.id, step.action);
    const decided = step.to === 'approved' || step.to === 'rejected';
    await this.tx.run(async (tx) => {
      await this.repo.update(ref.id, { status: step.to, ...(decided ? { decidedBy: ref.actorId, decidedAt: new Date() } : {}) }, null, tx);
      await this.log.record({ projectId: ref.projectId, actorUserId: ref.actorId, action: step.log, params: { title: change.title } }, tx);
    });
    this.auditor.emit(ref.actorId, PROJECT_AUDIT.changeChanged, ref.projectId, { changeId: ref.id, status: step.to });
  }

  private async open(projectId: string, id: string, action: Action): Promise<ChangeView> {
    const change = await this.repo.find(projectId, id);
    if (!change) throw new NotFoundError('ChangeRequest', id);
    if (!allows(action, change.status)) throw new ProjectChangeStateError(change.status);
    return change;
  }

  private async checkDeliverables(projectId: string, ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const deliverables = new Set((await this.plan.list(projectId)).filter((i) => i.level === 1).map((i) => i.id));
    if (ids.some((id) => !deliverables.has(id))) throw new ProjectChangeDeliverableError();
  }

  /** A payment or a target an item names must belong to this project. */
  private async checkItems(projectId: string, items: ChangeItemInput[]): Promise<void> {
    const wanted = items.flatMap((i) => i.values.flatMap((v) => (v.recordId ? [v] : [])));
    if (wanted.length === 0) return;
    const [payments, targets] = await Promise.all([this.payments.list(projectId), this.targets.list(projectId)]);
    const known = { payment_percent: new Set(payments.map((p) => p.id)), payment_amount: new Set(payments.map((p) => p.id)), target_value: new Set(targets.map((t) => t.id)) };
    if (wanted.some((v) => !(known[v.kind as keyof typeof known]?.has(v.recordId as string) ?? false))) throw new ProjectChangeItemRecordError();
  }
}
