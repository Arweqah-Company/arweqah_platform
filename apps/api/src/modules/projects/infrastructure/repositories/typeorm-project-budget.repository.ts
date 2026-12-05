import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { ExpenseStage } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectBudgetRepository } from '../../domain/contracts/project-budget.repository';
import { ProjectBudgetLine } from '../../domain/entities/project-budget-line.entity';
import type { BudgetLinePatch, BudgetUsageRow, BudgetLineView, BudgetLineWrite } from '../../domain/types/project-budget.types';

const num = (v: string | null): number | null => (v === null ? null : Number(v));
const toView = (l: ProjectBudgetLine): BudgetLineView => ({ id: l.id, projectId: l.projectId, deliverableId: l.deliverableId, expenseItemId: l.expenseItemId, description: l.description, planned: Number(l.planned), spent: num(l.spent), expectedOn: l.expectedOn, beneficiary: l.beneficiary, stage: l.stage as ExpenseStage, createdAt: l.createdAt });
const toColumns = (p: BudgetLinePatch) => ({ ...p, planned: p.planned === undefined ? undefined : String(p.planned), spent: p.spent === undefined ? undefined : p.spent === null ? null : String(p.spent) });

@Injectable()
export class TypeOrmProjectBudgetRepository extends ProjectBudgetRepository {
  constructor(@InjectRepository(ProjectBudgetLine) private readonly repo: Repository<ProjectBudgetLine>) {
    super();
  }

  async list(projectId: string): Promise<BudgetLineView[]> {
    return (await this.repo.find({ where: { projectId }, order: { createdAt: 'ASC' } })).map(toView);
  }

  async find(projectId: string, id: string): Promise<BudgetLineView | null> {
    const found = await this.repo.findOneBy({ id, projectId });
    return found ? toView(found) : null;
  }

  async itemsOn(deliverableId: string): Promise<string[]> {
    return (await this.repo.find({ where: { deliverableId }, select: { expenseItemId: true } })).map((l) => l.expenseItemId);
  }

  async insertMany(projectId: string, lines: BudgetLineWrite[], tx: TransactionContext): Promise<string[]> {
    const repo = managerOf(tx, this.repo.manager).getRepository(ProjectBudgetLine);
    const saved = await repo.save(lines.map((l) => repo.create({ projectId, ...toColumns(l), planned: String(l.planned), spent: l.spent === null ? null : String(l.spent) })));
    return saved.map((l) => l.id);
  }

  async update(id: string, patch: BudgetLinePatch, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(ProjectBudgetLine, { id }, toColumns(patch));
  }

  async remove(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).delete(ProjectBudgetLine, { id });
  }

  async usageOf(itemIds: string[]): Promise<BudgetUsageRow[]> {
    if (itemIds.length === 0) return [];
    const rows = await this.repo
      .createQueryBuilder('l')
      .innerJoin('projects', 'p', 'p.id = l.project_id')
      .innerJoin('project_plan_items', 'd', 'd.id = l.deliverable_id')
      .select(['l.id AS id', 'p.name AS project_name', 'd.name AS deliverable_name'])
      .where('l.expense_item_id IN (:...itemIds)', { itemIds })
      .getRawMany<{ id: string; project_name: string; deliverable_name: string }>();
    const lines = await this.repo.findBy({ id: In(rows.map((r) => r.id)) });
    const names = new Map(rows.map((r) => [r.id, r]));
    return lines.map((l) => ({ ...toView(l), projectName: names.get(l.id)?.project_name ?? '', deliverableName: names.get(l.id)?.deliverable_name ?? '' }));
  }

  countOnDeliverables(projectId: string, deliverableIds: string[]): Promise<number> {
    return deliverableIds.length ? this.repo.countBy({ projectId, deliverableId: In(deliverableIds) }) : Promise.resolve(0);
  }
}
