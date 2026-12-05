import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectPlanRepository, type PlanDraftView } from '../../domain/contracts/project-plan.repository';
import { ProjectPlanDraft } from '../../domain/entities/project-plan-draft.entity';
import { ProjectPlanDependency } from '../../domain/entities/project-plan-dependency.entity';
import { ProjectPlanItem } from '../../domain/entities/project-plan-item.entity';
import type { PlanDependencyView, PlanItemView, PlanItemWrite } from '../../domain/types/project-plan.types';

const toView = (i: ProjectPlanItem, links: PlanDependencyView[] = []): PlanItemView => ({ id: i.id, projectId: i.projectId, parentId: i.parentId, seq: i.seq, level: i.level, name: i.name, start: i.start, end: i.end, progress: i.progress, assigneeUserId: i.assigneeUserId, milestone: i.milestone, dependencies: links, actualStart: i.actualStart, actualEnd: i.actualEnd, noEarlierThan: i.noEarlierThan, bindingDate: i.bindingDate, note: i.note, tone: i.tone as PlanItemView['tone'], baselineStart: i.baselineStart, baselineEnd: i.baselineEnd });

@Injectable()
export class TypeOrmProjectPlanRepository extends ProjectPlanRepository {
  constructor(
    @InjectRepository(ProjectPlanItem) private readonly repo: Repository<ProjectPlanItem>,
    @InjectRepository(ProjectPlanDependency) private readonly links: Repository<ProjectPlanDependency>,
    @InjectRepository(ProjectPlanDraft) private readonly drafts: Repository<ProjectPlanDraft>,
  ) {
    super();
  }

  async list(projectId: string): Promise<PlanItemView[]> {
    const [items, links] = await Promise.all([this.repo.find({ where: { projectId }, order: { seq: 'ASC' } }), this.links.find({ where: { projectId } })]);
    const byItem = new Map<string, PlanDependencyView[]>();
    for (const l of links) byItem.set(l.itemId, [...(byItem.get(l.itemId) ?? []), { predecessorId: l.predecessorId, type: l.type as PlanDependencyView['type'], lag: l.lag }]);
    return items.map((i) => toView(i, byItem.get(i.id)));
  }

  async find(projectId: string, itemId: string): Promise<PlanItemView | null> {
    const found = await this.repo.findOneBy({ id: itemId, projectId });
    return found ? toView(found) : null;
  }

  async replace(projectId: string, items: PlanItemWrite[], tx: TransactionContext): Promise<void> {
    const repo = managerOf(tx, this.repo.manager).getRepository(ProjectPlanItem);
    const keep = items.map((i) => i.id);
    if (keep.length) await repo.delete({ projectId, id: Not(In(keep)) });
    else await repo.delete({ projectId });
    // A row's parent comes before it in the list, so saving in order never points at a row that does not exist yet.
    for (const item of items) await repo.upsert({ projectId, id: item.id, parentId: item.parentId, seq: item.seq, level: item.level, name: item.name, start: item.start, end: item.end, progress: item.progress, assigneeUserId: item.assigneeUserId, milestone: item.milestone, actualStart: item.actualStart, actualEnd: item.actualEnd, noEarlierThan: item.noEarlierThan, bindingDate: item.bindingDate, note: item.note, tone: item.tone }, ['id']);
    // Links are rewritten whole (both rows exist by now): the plan's own list is the truth.
    const linkRepo = managerOf(tx, this.repo.manager).getRepository(ProjectPlanDependency);
    await linkRepo.delete({ projectId });
    const rows = items.flatMap((i) => i.dependencies.map((d) => ({ projectId, itemId: i.id, predecessorId: d.predecessorId, type: d.type, lag: d.lag })));
    if (rows.length) await linkRepo.insert(rows);
  }

  async copyBaseline(projectId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectPlanItem).createQueryBuilder().update().set({ baselineStart: () => 'planned_start', baselineEnd: () => 'planned_end' }).where('project_id = :projectId', { projectId }).execute();
  }

  async setProgress(itemId: string, progress: number, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectPlanItem).update({ id: itemId }, { progress });
  }

  async draft(projectId: string): Promise<PlanDraftView | null> {
    const row = await this.drafts.findOneBy({ projectId });
    return row ? { items: row.items, savedBy: row.savedBy, savedAt: row.savedAt } : null;
  }

  async saveDraft(projectId: string, items: unknown[], actorId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectPlanDraft).upsert({ projectId, items: items as QueryDeepPartialEntity<unknown>[], savedBy: actorId, savedAt: new Date() }, ['projectId']);
  }

  async deleteDraft(projectId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectPlanDraft).delete({ projectId });
  }
}
