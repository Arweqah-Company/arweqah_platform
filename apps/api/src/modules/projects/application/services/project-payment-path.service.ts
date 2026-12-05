import { Injectable } from '@nestjs/common';
import { computeRows, DEFAULT_INVOICE_ORDER, PAYMENT_STEPS, projectKeyOf, type CompleteStepInput, type InvoiceStageId, type PathPerson, type PaymentPathDto, type PrintDocumentDto, type ReviseDraftInput, type SetStageInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { FilesService } from '../../../../core/files/application/files.service';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
import { ClientsService } from '../../../clients/application/services/clients.service';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectInvoiceSettingsRepository } from '../../domain/contracts/project-invoice-settings.repository';
import { ProjectPaymentStepRepository } from '../../domain/contracts/project-payment-step.repository';
import { ProjectPaymentRepository } from '../../domain/contracts/project-payment.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectPaymentReviseError, ProjectPaymentStepFileError, ProjectPaymentStepManualError, ProjectPaymentStepNotOpenError, ProjectPaymentStepSkipError } from '../../domain/errors/project.errors';
import { canRevise, stageMove, stepOpen, undoSet } from '../../domain/rules/billing-path';
import { planCodes } from '../../domain/rules/deliverable-codes';
import { paymentAmount } from '../../domain/rules/payment-figures';
import type { PaymentView } from '../../domain/types/project-payment.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { amountOfPayment, coveredDeliverables, documentFigures, documentNumber } from '../transformers/payment-document.transformer';
import { stagesOf, stateOf, type CanDo, type PathFacts } from '../transformers/payment-path.transformer';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';

const key = (action: string) => projectKeyOf('payments', action);
const KEY = { view: key('path_view'), amounts: key('view_amounts'), setStage: key('set_stage'), undo: key('undo_step'), revise: key('step_d4_object'), printDraft: key('print_draft'), printInvoice: key('print_invoice') };

interface Loaded {
  payment: PaymentView;
  facts: PathFacts;
  can: CanDo;
  amounts: boolean;
}

/** The billing path of one payment: the stages and steps with who did what, doing a step, asking for a change to the draft, taking a step back, moving the payment to a stage by hand, and the printable draft or invoice. Every method starts with `ProjectAccessService.guard`. */
@Injectable()
export class ProjectPaymentPathService {
  constructor(
    private readonly payments: ProjectPaymentRepository,
    private readonly steps: ProjectPaymentStepRepository,
    private readonly plan: ProjectPlanRepository,
    private readonly invoices: ProjectInvoiceSettingsRepository,
    private readonly contracts: ProjectContractRepository,
    private readonly projects: ProjectRepository,
    private readonly clients: ClientsService,
    private readonly people: PeopleLookupService,
    private readonly files: FilesService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
  ) {}

  async path(projectId: string, paymentId: string, actorId: string): Promise<PaymentPathDto> {
    await this.access.guard(projectId, actorId, KEY.view);
    const { payment, facts, can, amounts } = await this.load(projectId, paymentId, actorId);
    const [items, contract, revisions] = await Promise.all([this.plan.list(projectId), this.contracts.byProjects([projectId]), this.steps.revisions(paymentId)]);
    const codes = planCodes(items);
    const names = new Map(items.map((i) => [i.id, i.name]));
    const who = await this.who([...facts.steps.map((s) => s.doneBy), ...revisions.map((r) => r.requestedBy)]);
    const state = stateOf(facts);
    const stages = stagesOf(facts, who, can);
    return {
      paymentId, name: payment.name, percent: payment.percent, amount: amounts ? paymentAmount(contract.get(projectId)?.value ?? 0, payment.percent) : null, dueOn: payment.dueOn,
      deliverables: payment.deliverableIds.flatMap((id) => (names.has(id) ? [{ id, code: codes.get(id) ?? '', name: names.get(id) as string }] : [])),
      stages, current: stages.find((s) => s.status === 'current')?.id ?? 'done',
      revisions: revisions.map((r) => ({ reason: r.reason, by: r.requestedBy ? (who.get(r.requestedBy) ?? null) : null, at: r.at.toISOString() })),
      canRevise: can('step_d4_object') && canRevise(state), canSetStage: can('set_stage'), canPrintDraft: can('print_draft'), canPrintInvoice: can('print_invoice'),
    };
  }

  /** Does a step: only the next one (or the optional one of its stage); an attaching step takes the file just uploaded. */
  async complete(ctx: { projectId: string; paymentId: string; stepId: string; actorId: string }, input: CompleteStepInput): Promise<void> {
    const { projectId, paymentId, stepId, actorId } = ctx;
    const def = PAYMENT_STEPS.find((s) => s.id === stepId);
    if (!def) throw new NotFoundError('ProjectPaymentStep', stepId);
    await this.access.guard(projectId, actorId, key(`step_${stepId}`));
    if (input.skip && !def.optional) throw new ProjectPaymentStepSkipError();
    if (!input.skip && !!input.fileId !== def.attach) throw new ProjectPaymentStepFileError();
    const stored = input.fileId ? await this.files.getOwned(input.fileId, actorId) : null;
    await this.tx.run(async (tx) => {
      await this.steps.lock(paymentId, tx);
      const { facts, payment } = await this.load(projectId, paymentId, actorId);
      if (!stepOpen(def, stateOf(facts))) throw new ProjectPaymentStepNotOpenError();
      await this.steps.add(paymentId, [{ stepKey: stepId, doneBy: actorId, fileId: stored?.id ?? null, fileName: stored?.originalName ?? null, skipped: !!input.skip }], tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.paymentStep, params: { step: stepId, payment: payment.name } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.paymentStep, projectId, { paymentId, step: stepId });
  }

  /** A change to the issued draft: the reason is kept; the issue, the manager's approval and the attaching of the draft are taken back. */
  async reviseDraft(ctx: { projectId: string; paymentId: string; actorId: string }, input: ReviseDraftInput): Promise<void> {
    const { projectId, paymentId, actorId } = ctx;
    await this.access.guard(projectId, actorId, KEY.revise);
    await this.tx.run(async (tx) => {
      await this.steps.lock(paymentId, tx);
      const { facts, payment } = await this.load(projectId, paymentId, actorId);
      if (!canRevise(stateOf(facts))) throw new ProjectPaymentReviseError();
      await this.steps.remove(paymentId, ['d3', 'd4', 'd5'], tx);
      await this.steps.addRevision(paymentId, { reason: input.reason, requestedBy: actorId }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.paymentDraftRevised, params: { payment: payment.name } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.paymentDraftRevised, projectId, { paymentId });
  }

  /** Takes a step back with every step after it; a step moved by hand is not taken back. */
  async undo(ctx: { projectId: string; paymentId: string; stepId: string; actorId: string }): Promise<void> {
    const { projectId, paymentId, stepId, actorId } = ctx;
    await this.access.guard(projectId, actorId, KEY.undo);
    await this.tx.run(async (tx) => {
      await this.steps.lock(paymentId, tx);
      const { facts, payment } = await this.load(projectId, paymentId, actorId);
      const mine = facts.steps.find((s) => s.stepKey === stepId);
      if (!mine) throw new NotFoundError('ProjectPaymentStep', stepId);
      if (mine.manual) throw new ProjectPaymentStepManualError();
      await this.steps.remove(paymentId, undoSet(stepId, facts.order), tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.paymentStepUndone, params: { step: stepId, payment: payment.name } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.paymentStepUndone, projectId, { paymentId, step: stepId });
  }

  /** Puts the payment at a stage: what is before it is done by hand, what is from it on is cleared. */
  async setStage(ctx: { projectId: string; paymentId: string; actorId: string }, input: SetStageInput): Promise<void> {
    const { projectId, paymentId, actorId } = ctx;
    await this.access.guard(projectId, actorId, KEY.setStage);
    await this.tx.run(async (tx) => {
      await this.steps.lock(paymentId, tx);
      const { facts, payment } = await this.load(projectId, paymentId, actorId);
      const move = stageMove(input.stage, stateOf(facts));
      await this.steps.remove(paymentId, move.clear, tx);
      await this.steps.add(paymentId, move.mark.map((stepKey) => ({ stepKey, doneBy: actorId, manual: true })), tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.paymentStageSet, params: { to: input.stage, payment: payment.name } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.paymentStageSet, projectId, { paymentId, stage: input.stage });
  }

  /** The data of the printable draft or invoice; the amounts are left out for a role without the amounts key. */
  async document(ctx: { projectId: string; paymentId: string; actorId: string }, kind: PrintDocumentDto['kind']): Promise<PrintDocumentDto> {
    const { projectId, paymentId, actorId } = ctx;
    await this.access.guard(projectId, actorId, kind === 'draft' ? KEY.printDraft : KEY.printInvoice);
    const { payment, amounts } = await this.load(projectId, paymentId, actorId);
    const [project, contract, items, clients] = await Promise.all([this.projects.find(projectId), this.contracts.byProjects([projectId]), this.plan.list(projectId), this.clients.options()]);
    if (!project) throw new NotFoundError('Project', projectId);
    const codes = planCodes(items);
    const mine = contract.get(projectId);
    const amount = amountOfPayment(mine?.value, payment.percent, amounts);
    return {
      kind, number: documentNumber(kind, project, payment.position), projectName: project.name, client: clients.find((c) => c.id === project.clientId)?.name ?? null, paymentName: payment.name, date: todayInRiyadh(),
      deliverables: coveredDeliverables(payment.deliverableIds, items, codes),
      ...documentFigures(amount, amounts ? (mine?.vatPercent ?? null) : null),
    };
  }

  /** The stored file attached to a step, for the preview window or the download. */
  async fileOf(ctx: { projectId: string; paymentId: string; stepId: string; actorId: string }): Promise<StoredFile> {
    await this.access.guard(ctx.projectId, ctx.actorId, KEY.view);
    const { facts } = await this.load(ctx.projectId, ctx.paymentId, ctx.actorId);
    const fileId = facts.steps.find((s) => s.stepKey === ctx.stepId)?.fileId;
    if (!fileId) throw new NotFoundError('ProjectPaymentStepFile', ctx.stepId);
    return this.files.getGranted(fileId);
  }

  private async load(projectId: string, paymentId: string, actorId: string): Promise<Loaded> {
    const payment = (await this.payments.list(projectId)).find((p) => p.id === paymentId);
    if (!payment) throw new NotFoundError('ProjectPayment', paymentId);
    const [settings, steps, items, keys] = await Promise.all([this.invoices.find(projectId), this.steps.byPayments([paymentId]), this.plan.list(projectId), this.access.of(actorId, projectId)]);
    const progress = new Map(computeRows(items, todayInRiyadh(), new Map()).map((r) => [r.id, r.progress]));
    const order: InvoiceStageId[] = settings?.stageOrder ?? [...DEFAULT_INVOICE_ORDER];
    return { payment, facts: { order, steps: steps.get(paymentId) ?? [], deliverableIds: payment.deliverableIds, progress }, can: (suffix) => keys.keys.includes(key(suffix)), amounts: keys.keys.includes(KEY.amounts) };
  }

  private async who(ids: (string | null)[]): Promise<Map<string, PathPerson>> {
    const found = await this.people.describe([...new Set(ids.filter((i): i is string => !!i))]);
    return new Map([...found].map(([id, p]) => [id, { userId: id, nameAr: p.nameAr, nameEn: p.nameEn }]));
  }
}
