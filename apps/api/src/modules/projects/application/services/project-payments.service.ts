import { Injectable } from '@nestjs/common';
import { computeRows, DEFAULT_INVOICE_ORDER, projectKeyOf, type AppendPaymentsInput, type AppendPaymentsResultDto, type PaymentDto, type ProjectPaymentsPageDto, type SavePaymentsInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectInvoiceSettingsRepository } from '../../domain/contracts/project-invoice-settings.repository';
import { ProjectPaymentStepRepository } from '../../domain/contracts/project-payment-step.repository';
import { ProjectPaymentRepository } from '../../domain/contracts/project-payment.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectPaymentDeliverableError, ProjectPaymentsExceedContractError, ProjectPaymentsNeedContractError, ProjectPaymentStartedError, ProjectPaymentUnknownError } from '../../domain/errors/project.errors';
import { planCodes } from '../../domain/rules/deliverable-codes';
import { billingOf } from '../transformers/payment-path.transformer';
import { amountOf, forecast, isLate, percentOf, totalAmount } from '../../domain/rules/payment-figures';
import type { PaymentView, PaymentWrite } from '../../domain/types/project-payment.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectValueChangesService } from './project-value-changes.service';

const key = (action: string) => projectKeyOf('payments', action);
const KEY = { view: key('view_pays'), amounts: key('view_amounts'), edit: key('pays_edit'), importPays: key('import_payments') };

/** What an existing payment is written as when the list is saved again (its amount and share worked out against the contract value). */
const writeOf = (value: number, p: PaymentView): PaymentWrite => ({ id: p.id, name: p.name, amount: amountOf(value, p), percent: percentOf(value, amountOf(value, p)), dueOn: p.dueOn, deliverableIds: p.deliverableIds });

/** The payments of the contract: the list with each one's amount, due date and deliverables, the collection forecast by month, and the one save that adds, changes and deletes them. Every method starts with `ProjectAccessService.guard`. */
/** A money figure only for a person who holds the amounts key; null otherwise. */
const shown = <T>(allowed: boolean, figure: T | null | undefined): T | null => (allowed ? figure ?? null : null);

/** The payments' total in SAR and as a share of the contract value; both come from the amounts, never from the rounded shares (FR-287). */
function totalsOf(rows: { amount: number | null; percent: number }[], value: number | null): { amount: number | null; percent: number } {
  if (value === null) return { amount: null, percent: totalAmount(rows.map((r) => r.percent)) };
  const amount = totalAmount(rows.map((r) => amountOf(value, r)));
  return { amount, percent: percentOf(value, amount) };
}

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
      return { id: r.id, name: r.name, percent: r.percent, amount: shown(amounts, amountOf(mine?.value, r)), dueOn: r.dueOn, late: billing.current !== 'done' && isLate(r.dueOn, today), billing, deliverables: r.deliverableIds.flatMap((id) => (byId.has(id) ? [{ id, code: codes.get(id) ?? '', name: (byId.get(id) as { name: string }).name }] : [])) };
    });
    const totals = totalsOf(rows, mine?.value ?? null);
    return {
      hasContract: !!mine,
      contractValue: shown(amounts, mine?.value),
      totalPercent: totals.percent,
      totalAmount: shown(amounts, totals.amount),
      collected: shown(amounts, payments.filter((p) => p.billing.current === 'done').reduce((a, p) => a + (p.amount ?? 0), 0)),
      payments,
      forecast: amounts ? forecast(payments.map((p) => ({ amount: p.amount ?? 0, dueOn: p.dueOn, late: p.late }))) : [],
      deliverables: items.filter((i) => i.level === 1).map((i) => ({ id: i.id, code: codes.get(i.id) ?? '', name: i.name })),
    };
  }

  /** Makes the payments exactly the list given; the amounts may add up to less than the contract value (the page warns) but never to more. The contract must exist (FR-287). */
  async save(projectId: string, input: SavePaymentsInput, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.edit);
    const [existing, items, value] = await Promise.all([this.repo.list(projectId), this.plan.list(projectId), this.contractValue(projectId)]);
    const mine = new Set(existing.map((p) => p.id));
    if (input.payments.some((p) => p.id && !mine.has(p.id))) throw new ProjectPaymentUnknownError();
    const kept = new Set(input.payments.flatMap((p) => (p.id ? [p.id] : [])));
    const removed = existing.filter((p) => !kept.has(p.id)).map((p) => p.id);
    if (removed.length && [...(await this.steps.byPayments(removed)).values()].some((v) => v.length > 0)) throw new ProjectPaymentStartedError();
    const deliverables = new Set(items.filter((i) => i.level === 1).map((i) => i.id));
    if (input.payments.some((p) => p.deliverableIds.some((id) => !deliverables.has(id)))) throw new ProjectPaymentDeliverableError();
    if (totalAmount(input.payments.map((p) => p.amount)) > value) throw new ProjectPaymentsExceedContractError();
    const edits = input.payments.flatMap((p) => { const old = existing.find((e) => e.id === p.id); return old && amountOf(value, old) !== p.amount ? [{ kind: 'payment_amount' as const, recordId: old.id, recordName: old.name, before: String(amountOf(value, old)), after: String(p.amount) }] : []; });
    await this.tx.run(async (tx) => {
      await this.values.record({ projectId, actorId }, edits, input.reason, tx);
      await this.repo.replace(projectId, input.payments.map((p) => ({ ...p, percent: percentOf(value, p.amount) })), tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.paymentsSaved, params: { count: String(input.payments.length) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.paymentsSaved, projectId, { count: input.payments.length });
  }

  /** Adds the payments of a file after the ones the project has (FR-286): a row whose deliverable is not in the plan, or that would take the total past the contract value, is refused and the others are added. */
  async append(projectId: string, input: AppendPaymentsInput, actorId: string): Promise<AppendPaymentsResultDto> {
    await this.access.guard(projectId, actorId, KEY.importPays);
    const [existing, items, value] = await Promise.all([this.repo.list(projectId), this.plan.list(projectId), this.contractValue(projectId)]);
    const deliverables = new Set(items.filter((i) => i.level === 1).map((i) => i.id));
    const refused: AppendPaymentsResultDto['refused'] = [];
    const accepted: PaymentWrite[] = [];
    let total = totalAmount(existing.map((p) => amountOf(value, p)));
    for (const [index, row] of input.payments.entries()) {
      if (row.deliverableIds.some((id) => !deliverables.has(id))) refused.push({ index, reason: 'unknown_deliverable' });
      else if (totalAmount([total, row.amount]) > value) refused.push({ index, reason: 'exceeds_contract' });
      else { accepted.push({ ...row, percent: percentOf(value, row.amount) }); total = totalAmount([total, row.amount]); }
    }
    if (accepted.length === 0) return { added: 0, refused };
    await this.tx.run(async (tx) => {
      await this.repo.replace(projectId, [...existing.map((p) => writeOf(value, p)), ...accepted], tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.paymentsSaved, params: { count: String(accepted.length) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.paymentsSaved, projectId, { count: accepted.length });
    return { added: accepted.length, refused };
  }

  /** The contract value before tax; payments are written in money, so a project with no contract cannot have them saved. */
  private async contractValue(projectId: string): Promise<number> {
    const contract = (await this.contracts.byProjects([projectId])).get(projectId);
    if (!contract) throw new ProjectPaymentsNeedContractError();
    return contract.value;
  }
}
