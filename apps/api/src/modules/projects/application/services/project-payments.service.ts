import { Injectable } from '@nestjs/common';
import { projectKeyOf, type PaymentDto, type ProjectPaymentsPageDto, type SavePaymentsInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectPaymentRepository } from '../../domain/contracts/project-payment.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectPaymentDeliverableError, ProjectPaymentUnknownError } from '../../domain/errors/project.errors';
import { planCodes } from '../../domain/rules/deliverable-codes';
import { forecast, isLate, paymentAmount, totalPercent } from '../../domain/rules/payment-figures';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';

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
  ) {}

  async page(projectId: string, actorId: string): Promise<ProjectPaymentsPageDto> {
    await this.access.guard(projectId, actorId, KEY.view);
    const amounts = (await this.access.of(actorId, projectId)).keys.includes(KEY.amounts);
    const [rows, contract, items] = await Promise.all([this.repo.list(projectId), this.contracts.byProjects([projectId]), this.plan.list(projectId)]);
    const mine = contract.get(projectId) ?? null;
    const codes = planCodes(items);
    const byId = new Map(items.map((i) => [i.id, i]));
    const today = todayInRiyadh();
    const value = mine?.value ?? 0;
    const payments: PaymentDto[] = rows.map((r) => ({ id: r.id, name: r.name, percent: r.percent, amount: amounts ? paymentAmount(value, r.percent) : null, dueOn: r.dueOn, late: isLate(r.dueOn, today), deliverables: r.deliverableIds.flatMap((id) => (byId.has(id) ? [{ id, code: codes.get(id) ?? '', name: (byId.get(id) as { name: string }).name }] : [])) }));
    return {
      hasContract: !!mine,
      contractValue: amounts && mine ? mine.value : null,
      totalPercent: totalPercent(rows),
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
    const deliverables = new Set(items.filter((i) => i.level === 1).map((i) => i.id));
    if (input.payments.some((p) => p.deliverableIds.some((id) => !deliverables.has(id)))) throw new ProjectPaymentDeliverableError();
    await this.tx.run(async (tx) => {
      await this.repo.replace(projectId, input.payments, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.paymentsSaved, params: { count: String(input.payments.length) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.paymentsSaved, projectId, { count: input.payments.length });
  }
}
