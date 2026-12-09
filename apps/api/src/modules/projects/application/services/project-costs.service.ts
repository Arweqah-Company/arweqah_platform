import { Injectable } from '@nestjs/common';
import { projectKeyOf, type AddBudgetLinesInput, type CostLevel, type CostLevelRowDto, type CostMonthRowDto, type ExpenseItemDto, type ExpenseStage, type ProjectCostsDto, type UpdateBudgetLineInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { ExpenseItemsService } from '../../../expense-items/application/services/expense-items.service';
import { ProjectBudgetRepository } from '../../domain/contracts/project-budget.repository';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectBudgetDeliverableError, ProjectBudgetDuplicateError, ProjectBudgetItemError } from '../../domain/errors/project.errors';
import { costFigures, costMonths, levelRow, remainingOf, spentOf } from '../../domain/rules/cost-figures';
import { planCodes } from '../../domain/rules/deliverable-codes';
import type { BudgetLineView } from '../../domain/types/project-budget.types';
import type { PlanItemView } from '../../domain/types/project-plan.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';

const key = (action: string) => projectKeyOf('costs', action);
const KEY = { view: key('view'), budget: key('view_budget'), add: key('budget_add'), edit: key('budget_edit'), remove: key('budget_delete'), status: key('set_status'), spent: key('mark_spent'), cancel: key('cancel') };
const byCode = (a: { code?: string; deliverableCode?: string }, b: { code?: string; deliverableCode?: string }) => (a.code ?? a.deliverableCode ?? '').localeCompare(b.code ?? b.deliverableCode ?? '', undefined, { numeric: true });
const LEVEL_OF: Record<CostLevel, number> = { stamp: 1, group: 2, item: 3 };

/** The key that moves a line into a stage: planned and due need `set_status`, spent and unsettled `mark_spent`, cancelled `cancel`. */
export const stageKey = (stage: ExpenseStage): string => (stage === 'cancelled' ? KEY.cancel : stage === 'spent' || stage === 'unsettled' ? KEY.spent : KEY.status);

/** The costs tab: budget lines on the deliverables of the plan, taken from the expense catalog; each is also the spending item (its stage). Every method starts with `ProjectAccessService.guard`. */
@Injectable()
export class ProjectCostsService {
  constructor(
    private readonly budget: ProjectBudgetRepository,
    private readonly plan: ProjectPlanRepository,
    private readonly contracts: ProjectContractRepository,
    private readonly catalog: ExpenseItemsService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
  ) {}

  async get(projectId: string, actorId: string): Promise<ProjectCostsDto> {
    await this.access.guard(projectId, actorId, KEY.budget);
    const [lines, contract] = await Promise.all([this.budget.list(projectId), this.contractOf(projectId)]);
    const [described, catalog] = await Promise.all([this.describe(projectId, lines), this.catalog.list()]);
    return { figures: costFigures(lines, contract), ...described, catalog: catalog.filter((n) => n.selectable).map((n) => ({ id: n.id, name: n.name, path: n.path })) };
  }

  async add(projectId: string, input: AddBudgetLinesInput, actorId: string): Promise<string[]> {
    await this.access.guard(projectId, actorId, KEY.add);
    for (const line of input.lines) if (line.stage !== 'planned') await this.access.assertKey(actorId, projectId, stageKey(line.stage));
    await this.checkDeliverable(projectId, input.deliverableId);
    await this.checkItems(input.deliverableId, input.lines.map((l) => l.expenseItemId));
    const ids = await this.tx.run(async (tx) => {
      const made = await this.budget.insertMany(projectId, input.lines.map((l) => ({ ...l, deliverableId: input.deliverableId, createdBy: actorId })), tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.budgetAdded, params: { count: String(made.length) } }, tx);
      return made;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.budgetAdded, projectId, { deliverableId: input.deliverableId, count: ids.length });
    return ids;
  }

  async update(projectId: string, lineId: string, input: UpdateBudgetLineInput, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.edit);
    const line = await this.open(projectId, lineId);
    if (line.stage !== input.stage) await this.access.assertKey(actorId, projectId, stageKey(input.stage));
    if (input.expenseItemId !== line.expenseItemId) await this.checkItems(line.deliverableId, [input.expenseItemId]);
    await this.tx.run(async (tx) => {
      await this.budget.update(lineId, { expenseItemId: input.expenseItemId, description: input.description, planned: input.planned, expectedOn: input.expectedOn, beneficiary: input.beneficiary, stage: input.stage, spent: input.spent }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.budgetChanged, params: { from: line.stage, to: input.stage } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.budgetChanged, projectId, { lineId, stage: input.stage });
  }

  async remove(projectId: string, lineId: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.remove);
    await this.open(projectId, lineId);
    await this.tx.run(async (tx) => {
      await this.budget.remove(lineId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.budgetDeleted, params: {} }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.budgetDeleted, projectId, { lineId });
  }

  /** The «spending items» statistics: the lines gathered by the catalog node at the level asked, biggest budget first. */
  async stats(projectId: string, level: CostLevel, actorId: string): Promise<CostLevelRowDto[]> {
    await this.access.guard(projectId, actorId, KEY.view);
    const [lines, catalog] = await Promise.all([this.budget.list(projectId), this.catalog.list()]);
    const byId = new Map(catalog.map((n) => [n.id, n]));
    const total = costFigures(lines, null).budget;
    const groups = new Map<string, BudgetLineView[]>();
    for (const l of lines) {
      const node = this.ancestorAt(byId, l.expenseItemId, LEVEL_OF[level]);
      if (node) groups.set(node.id, [...(groups.get(node.id) ?? []), l]);
    }
    return [...groups].map(([id, of]) => levelRow({ nodeId: id, name: (byId.get(id) as ExpenseItemDto).name, path: (byId.get(id) as ExpenseItemDto).path }, of, total)).sort((a, b) => b.budget - a.budget);
  }

  async months(projectId: string, actorId: string): Promise<CostMonthRowDto[]> {
    await this.access.guard(projectId, actorId, KEY.view);
    return costMonths(await this.budget.list(projectId));
  }

  private async open(projectId: string, lineId: string): Promise<BudgetLineView> {
    const line = await this.budget.find(projectId, lineId);
    if (!line) throw new NotFoundError('BudgetLine', lineId);
    return line;
  }

  private async contractOf(projectId: string): Promise<{ value: number; vatPercent: number } | null> {
    const contract = (await this.contracts.byProjects([projectId])).get(projectId);
    return contract ? { value: Number(contract.value), vatPercent: Number(contract.vatPercent) } : null;
  }

  private async checkDeliverable(projectId: string, deliverableId: string): Promise<PlanItemView> {
    const item = await this.plan.find(projectId, deliverableId);
    if (!item) throw new NotFoundError('PlanItem', deliverableId);
    if (item.level !== 1) throw new ProjectBudgetDeliverableError();
    return item;
  }

  /** Each item must be a node the catalog lets a line pick, and must not be on the deliverable yet. */
  private async checkItems(deliverableId: string, itemIds: string[]): Promise<void> {
    const pickable = new Set((await this.catalog.list()).filter((n) => n.selectable).map((n) => n.id));
    if (itemIds.some((id) => !pickable.has(id))) throw new ProjectBudgetItemError();
    const used = new Set(await this.budget.itemsOn(deliverableId));
    if (itemIds.some((id) => used.has(id))) throw new ProjectBudgetDuplicateError();
  }

  /** The catalog node at the level asked above (or at) the picked one; a group picked itself (it has no items) stays that group at the item level. */
  private ancestorAt(byId: Map<string, ExpenseItemDto>, id: string, level: number): ExpenseItemDto | undefined {
    let node = byId.get(id);
    while (node && node.level > level) node = node.parentId ? byId.get(node.parentId) : undefined;
    return node;
  }

  private async describe(projectId: string, lines: BudgetLineView[]): Promise<Pick<ProjectCostsDto, 'lines' | 'deliverables'>> {
    const [items, catalog] = await Promise.all([this.plan.list(projectId), this.catalog.list()]);
    const codes = planCodes(items);
    const names = new Map(items.map((i) => [i.id, i.name]));
    const byId = new Map(catalog.map((n) => [n.id, n]));
    const deliverables = items.filter((i) => i.level === 1).map((i) => ({ id: i.id, code: codes.get(i.id) ?? '', name: i.name })).sort(byCode);
    const described = lines
      .map((l) => ({ id: l.id, deliverableId: l.deliverableId, deliverableName: names.get(l.deliverableId) ?? '', deliverableCode: codes.get(l.deliverableId) ?? '', expenseItemId: l.expenseItemId, itemName: byId.get(l.expenseItemId)?.name ?? '', path: byId.get(l.expenseItemId)?.path ?? [], description: l.description, planned: l.planned, spent: spentOf(l), remaining: remainingOf(l), expectedOn: l.expectedOn, beneficiary: l.beneficiary, stage: l.stage }))
      .sort(byCode);
    return { lines: described, deliverables };
  }
}
