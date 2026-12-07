import { Injectable } from '@nestjs/common';
import { DEFAULT_INVOICE_ORDER, projectKeyOf, type ChangeRequestDto, type ProjectContractPageDto, type SaveContractInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ClientsService } from '../../../clients/application/services/clients.service';
import { ProjectChangeEmailRepository } from '../../domain/contracts/project-change-email.repository';
import { ProjectChangeRepository } from '../../domain/contracts/project-change.repository';
import { ProjectInvoiceSettingsRepository } from '../../domain/contracts/project-invoice-settings.repository';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { approvedImpact, monthsBetween } from '../../domain/rules/contract-figures';
import { isPartial } from '../../domain/rules/value-changes';
import { ProjectPaymentRepository } from '../../domain/contracts/project-payment.repository';
import { ProjectTargetRepository } from '../../domain/contracts/project-target.repository';
import { ProjectValueChangeRepository } from '../../domain/contracts/project-value-change.repository';
import { planCodes } from '../../domain/rules/deliverable-codes';
import type { ChangeView } from '../../domain/types/project-change.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectValueChangesService } from './project-value-changes.service';

const key = (action: string) => projectKeyOf('payments', action);
export const CONTRACT_KEY = { view: key('view_contract'), amounts: key('view_amounts'), add: key('add_contract'), edit: key('edit_contract'), changes: key('chg_view'), emailLog: key('chg_email_log') };
const round = (n: number) => Math.round(n * 100) / 100;

type Mine = NonNullable<ProjectContractPageDto['contract']> | null;

/** The contract and its figures; the amounts are left out (null) for a person without the amounts key. */
function figuresOf({ mine, approved, amounts }: { mine: Mine; approved: number; amounts: boolean }): Pick<ProjectContractPageDto, 'contract' | 'approvedImpact' | 'currentValue'> {
  return {
    contract: mine ? { ...mine, value: amounts ? mine.value : null, vatPercent: amounts ? mine.vatPercent : null } : null,
    approvedImpact: amounts ? approved : null,
    currentValue: amounts && mine && mine.value !== null ? round(mine.value) : null,
  };
}

/** What the plan deliverables are called, for the change requests that touch them. */
export async function describeChanges(deps: { plan: ProjectPlanRepository; people: PeopleLookupService }, projectId: string, changes: ChangeView[], amounts: boolean): Promise<ChangeRequestDto[]> {
  const { plan, people } = deps;
  const items = await plan.list(projectId);
  const codes = planCodes(items);
  const byId = new Map(items.map((i) => [i.id, i]));
  const who = await people.describe(changes.flatMap((c) => (c.createdBy ? [c.createdBy] : [])));
  return changes.map((c) => ({ id: c.id, seq: c.seq, title: c.title, requestedOn: c.requestedOn, valueImpact: amounts ? c.valueImpact : null, durationImpact: c.durationImpact, assessment: c.assessment, description: c.description, status: c.status, deliverables: c.deliverableIds.flatMap((id) => (byId.has(id) ? [{ id, code: codes.get(id) ?? '', name: (byId.get(id) as { name: string }).name }] : [])), createdBy: c.createdBy && who.get(c.createdBy) ? { userId: c.createdBy, nameAr: (who.get(c.createdBy) as { nameAr: string }).nameAr, nameEn: (who.get(c.createdBy) as { nameEn: string }).nameEn } : null, decidedAt: c.decidedAt ? c.decidedAt.toISOString() : null, email: null, items: [], addendumFileId: c.addendumFileId, noAddendum: false }));
}

/** The contract side of the «Payments and contract» tab: the contract card and the figures, adding and editing the contract. Every method starts with `ProjectAccessService.guard`. */
@Injectable()
export class ProjectContractService {
  constructor(
    private readonly contracts: ProjectContractRepository,
    private readonly changes: ProjectChangeRepository,
    private readonly projects: ProjectRepository,
    private readonly plan: ProjectPlanRepository,
    private readonly clients: ClientsService,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly tx: TransactionRunner,
    private readonly log: ProjectActivityService,
    private readonly auditor: ProjectAuditService,
    private readonly invoices: ProjectInvoiceSettingsRepository,
    private readonly emails: ProjectChangeEmailRepository,
    private readonly values: ProjectValueChangesService,
    private readonly items: ProjectValueChangeRepository,
    private readonly payments: ProjectPaymentRepository,
    private readonly targets: ProjectTargetRepository,
  ) {}

  async page(projectId: string, actorId: string): Promise<ProjectContractPageDto> {
    await this.access.guard(projectId, actorId, CONTRACT_KEY.view);
    const project = await this.projects.find(projectId);
    if (!project) throw new NotFoundError('Project', projectId);
    const keys = (await this.access.of(actorId, projectId)).keys;
    const amounts = keys.includes(CONTRACT_KEY.amounts);
    const [contract, changes, clients, items, billing] = await Promise.all([this.contracts.byProjects([projectId]), this.changes.list(projectId), this.clients.options(), this.plan.list(projectId), this.invoices.find(projectId)]);
    const mine = contract.get(projectId) ?? null;
    const approved = approvedImpact(changes);
    const codes = planCodes(items);
    return {
      ...figuresOf({ mine, approved, amounts }),
      startDate: project.startDate,
      endDate: project.endDate,
      months: monthsBetween(project.startDate, project.endDate),
      client: clients.find((c) => c.id === project.clientId)?.name ?? null,
      changes: keys.includes(CONTRACT_KEY.changes) ? await this.changesOf(projectId, changes, { amounts, emails: keys.includes(CONTRACT_KEY.emailLog) }) : [],
      billing: billing ?? { stageOrder: DEFAULT_INVOICE_ORDER, effectiveFrom: null, issueDays: 3, certAlertDays: 30 },
      deliverables: items.filter((i) => i.level === 1).map((i) => ({ id: i.id, code: codes.get(i.id) ?? '', name: i.name })),
    };
  }

  /** Each request with its items: what they ask, which values were executed (who, when, what was entered) and whether the signed addendum is missing. */
  private async withItems(projectId: string, described: ChangeRequestDto[]): Promise<ChangeRequestDto[]> {
    const items = await this.items.itemsOf(described.map((c) => c.id));
    const [payments, targets] = await Promise.all([this.payments.list(projectId), this.targets.list(projectId)]);
    const names = new Map([...payments.map((p) => [p.id, p.name] as const), ...targets.map((t) => [t.id, t.name] as const)]);
    const who = await this.people.describe(items.flatMap((i) => i.values.flatMap((v) => (v.executedBy ? [v.executedBy] : []))));
    return described.map((c) => {
      const mine = items.filter((i) => i.changeId === c.id).map((i) => ({ id: i.id, title: i.title, values: i.values.map((v) => ({ kind: v.kind, recordId: v.recordId, recordName: v.recordId ? (names.get(v.recordId) ?? null) : null, newValue: v.newValue, executedAt: v.executedAt, executedBy: v.executedBy && who.get(v.executedBy) ? { userId: v.executedBy, nameAr: (who.get(v.executedBy) as { nameAr: string }).nameAr, nameEn: (who.get(v.executedBy) as { nameEn: string }).nameEn } : null, appliedValue: v.appliedValue, partial: isPartial(v) })) }));
      const executed = mine.some((i) => i.values.some((v) => v.executedAt !== null));
      return { ...c, items: mine, noAddendum: executed && c.addendumFileId === null };
    });
  }

  /** The change requests as the tab shows them; with the e-mail log key each carries its latest e-mail to the client. */
  private async changesOf(projectId: string, changes: ChangeView[], shown: { amounts: boolean; emails: boolean }): Promise<ChangeRequestDto[]> {
    const described = await this.withItems(projectId, await describeChanges({ plan: this.plan, people: this.people }, projectId, changes, shown.amounts));
    if (!shown.emails) return described;
    const sent = await this.emails.listOfProject(projectId);
    return described.map((c) => {
      const mine = sent.filter((e) => e.changeId === c.id);
      const last = mine[0];
      return last ? { ...c, email: { status: last.status, at: last.sentAt.toISOString(), count: mine.length } } : c;
    });
  }

  /** Adds the contract (needs `add_contract`) or edits it (needs `edit_contract`). Changing the value of an existing contract needs a reason (FR-275): the value changes only by this edit, never by a change request on its own. */
  async save(projectId: string, input: SaveContractInput, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, CONTRACT_KEY.view);
    const existing = (await this.contracts.byProjects([projectId])).get(projectId);
    await this.access.assertKey(actorId, projectId, existing ? CONTRACT_KEY.edit : CONTRACT_KEY.add);
    const { reason, ...contract } = input;
    await this.tx.run(async (tx) => {
      if (existing) await this.values.record({ projectId, actorId }, [{ kind: 'contract_value', recordId: null, recordName: null, before: String(existing.value), after: String(contract.value) }], reason, tx);
      await this.contracts.save(projectId, contract, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.contractSaved, params: { added: existing ? 'no' : 'yes' } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.contractSaved, projectId, { added: !existing });
  }
}
