import { Injectable } from '@nestjs/common';
import { computeRows, DEFAULT_INVOICE_ORDER, projectKeyOf, type PaymentDto, type ProjectPaymentsPageDto, type SavePaymentsInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectInvoiceSettingsRepository } from '../../domain/contracts/project-invoice-settings.repository';
import { ProjectPaymentStepRepository } from '../../domain/contracts/project-payment-step.repository';
import { ProjectPaymentRepository } from '../../domain/contracts/project-payment.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectPaymentDeliverableError, ProjectPaymentStartedError, ProjectPaymentUnknownError } from '../../domain/errors/project.errors';
import { planCodes } from '../../domain/rules/deliverable-codes';
import { billingOf } from '../transformers/payment-path.transformer';
import { forecast, isLate, paymentAmount, totalPercent } from '../../domain/rules/payment-figures';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectValueChangesService } from './project-value-changes.service';

const key = (action: string) => projectKeyOf('payments', action);
const KEY = { view: key('view_pays'), amounts: key('view_amounts'), edit: key('pays_edit') };

/** The payments of the contract: the list with each one's amount, due date and deliverables, the collection forecast by month, and the one save that adds, changes and deletes them. Every method starts with `ProjectAccessService.guard`. */
@Injectable()
export class ProjectPaymentsService {
  constructor(
    private readonly repo: ProjectPaymentRepository,
    private readonly contracts: ProjectContractRepository,
    private readonly plan: ProjectPlanRepository,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
    private readonly steps: ProjectPaymentStepRepository,
    private readonly invoices: ProjectInvoiceSettingsRepository,
    private readonly values: ProjectValueChangesService,
  ) {}

  async page(projectId: string, actorId: string): Promise<ProjectPaymentsPageDto> {
    await this.access.guard(projectId, actorId, KEY.view);
    return this.present(projectId, (await this.access.of(actorId, projectId)).keys);
  }

  /** The owner party's view of the payments: the amounts (they signed the contract), no team-only controls. */
  presentForOwner(projectId: string): Promise<ProjectPaymentsPageDto> {
    return this.present(projectId, [KEY.amounts]);
  }

  /** The page for a reader that holds exactly `keys` (the team member's, or the owner party's: its amounts only). */
  async present(projectId: string, keys: string[]): Promise<ProjectPaymentsPageDto> {
    const amounts = keys.includes(KEY.amounts);
    const [rows, contract, items, settings] = await Promise.all([this.repo.list(projectId), this.contracts.byProjects([projectId]), this.plan.list(projectId), this.invoices.find(projectId)]);
    const steps = await this.steps.byPayments(rows.map((r) => r.id));
    const mine = contract.get(projectId) ?? null;
    const codes = planCodes(items);
    const byId = new Map(items.map((i) => [i.id, i]));
    const progress = new Map(computeRows(items, todayInRiyadh(), new Map()).map((r) => [r.id, r.progress]));
    const order = settings?.stageOrder ?? [...DEFAULT_INVOICE_ORDER];
    const today = todayInRiyadh();
    const payments: PaymentDto[] = rows.map((r) => {
      const billing = billingOf({ order, steps: steps.get(r.id) ?? [], deliverableIds: r.deliverableIds, progress }, (suffix) => keys.includes(key(suffix)));
      return { id: r.id, name: r.name, percent: r.percent, amount: amounts ? paymentAmount(mine?.value ?? 0, r.percent) : null, dueOn: r.dueOn, late: billing.current !== 'done' && isLate(r.dueOn, today), billing, deliverables: r.deliverableIds.flatMap((id) => (byId.has(id) ? [{ id, code: codes.get(id) ?? '', name: (byId.get(id) as { name: string }).name }] : [])) };
    });
    return {
      hasContract: !!mine,
      contractValue: amounts && mine ? mine.value : null,
      totalPercent: totalPercent(rows),
      collected: amounts ? payments.filter((p) => p.billing.current === 'done').reduce((a, p) => a + (p.amount ?? 0), 0) : null,
      payments,
      forecast: amounts ? forecast(payments.map((p) => ({ amount: p.amount ?? 0, dueOn: p.dueOn, late: p.late }))) : [],
      deliverables: items.filter((i) => i.level === 1).map((i) => ({ id: i.id, code: codes.get(i.id) ?? '', name: i.name })),
    };
  }

  /** Makes the payments exactly the list given; the sum of the shares may differ from 100 (the page warns). */
  async save(projectId: string, input: SavePaymentsInput, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.edit);
    const [existing, items] = await Promise.all([this.repo.list(projectId), this.plan.list(projectId)]);
    const mine = new Set(existing.map((p) => p.id));
    if (input.payments.some((p) => p.id && !mine.has(p.id))) throw new ProjectPaymentUnknownError();
    const kept = new Set(input.payments.flatMap((p) => (p.id ? [p.id] : [])));
    const removed = existing.filter((p) => !kept.has(p.id)).map((p) => p.id);
    if (removed.length && [...(await this.steps.byPayments(removed)).values()].some((v) => v.length > 0)) throw new ProjectPaymentStartedError();
    const deliverables = new Set(items.filter((i) => i.level === 1).map((i) => i.id));
    if (input.payments.some((p) => p.deliverableIds.some((id) => !deliverables.has(id)))) throw new ProjectPaymentDeliverableError();
    const edits = input.payments.flatMap((p) => { const old = existing.find((e) => e.id === p.id); return old && old.percent !== p.percent ? [{ kind: 'payment_percent' as const, recordId: old.id, recordName: old.name, before: String(old.percent), after: String(p.percent) }] : []; });
    await this.tx.run(async (tx) => {
      await this.values.record({ projectId, actorId }, edits, input.reason, tx);
      await this.repo.replace(projectId, input.payments, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.paymentsSaved, params: { count: String(input.payments.length) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.paymentsSaved, projectId, { count: input.payments.length });
  }
}
