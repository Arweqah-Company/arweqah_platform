import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectPlanRepository, type PlanDraftView } from '../../domain/contracts/project-plan.repository';
import { ProjectPlanDraft } from '../../domain/entities/project-plan-draft.entity';
import { ProjectPlanItem } from '../../domain/entities/project-plan-item.entity';
import type { PlanItemView, PlanItemWrite } from '../../domain/types/project-plan.types';

const toView = (i: ProjectPlanItem): PlanItemView => ({ id: i.id, projectId: i.projectId, parentId: i.parentId, seq: i.seq, level: i.level, name: i.name, start: i.start, end: i.end, progress: i.progress, assigneeUserId: i.assigneeUserId, milestone: i.milestone });

@Injectable()
export class TypeOrmProjectPlanRepository extends ProjectPlanRepository {
  constructor(
    @InjectRepository(ProjectPlanItem) private readonly repo: Repository<ProjectPlanItem>,
    @InjectRepository(ProjectPlanDraft) private readonly drafts: Repository<ProjectPlanDraft>,
  ) {
    super();
  }

  async list(projectId: string): Promise<PlanItemView[]> {
    return (await this.repo.find({ where: { projectId }, order: { seq: 'ASC' } })).map(toView);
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
    for (const item of items) await repo.upsert({ projectId, ...item }, ['id']);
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
