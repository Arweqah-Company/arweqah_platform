import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { StageLinkKind } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectStageRepository, type ExtraItemView, type StageMark } from '../../domain/contracts/project-stage.repository';
import { ProjectStageCheck, ProjectStageExtraItem, ProjectStageSkip } from '../../domain/entities/project-stage.entities';
import type { ExtraItemWrite } from '../../domain/types/project-stage.types';

const toView = (e: ProjectStageExtraItem): ExtraItemView => ({ id: e.id, projectId: e.projectId, stage: e.stage, name: e.name, linkKind: e.linkKind as StageLinkKind, linkRef: e.linkRef });

@Injectable()
export class TypeOrmProjectStageRepository extends ProjectStageRepository {
  constructor(
    @InjectRepository(ProjectStageCheck) private readonly checks: Repository<ProjectStageCheck>,
    @InjectRepository(ProjectStageSkip) private readonly skipRows: Repository<ProjectStageSkip>,
    @InjectRepository(ProjectStageExtraItem) private readonly extraRows: Repository<ProjectStageExtraItem>,
  ) {
    super();
  }

  async ticked(projectId: string): Promise<Set<string>> {
    return new Set((await this.checks.findBy({ projectId })).map((c) => c.itemId));
  }

  async skips(projectId: string): Promise<Map<string, string | null>> {
    return new Map((await this.skipRows.findBy({ projectId })).map((s) => [s.itemId, s.reason]));
  }

  async extras(projectId: string): Promise<ExtraItemView[]> {
    return (await this.extraRows.find({ where: { projectId }, order: { createdAt: 'ASC' } })).map(toView);
  }

  async findExtra(projectId: string, itemId: string): Promise<ExtraItemView | null> {
    const found = await this.extraRows.findOneBy({ id: itemId, projectId });
    return found ? toView(found) : null;
  }

  async tick({ projectId, itemId, actorId }: StageMark, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.checks.manager).getRepository(ProjectStageCheck).upsert({ projectId, itemId, checkedBy: actorId }, ['projectId', 'itemId']);
  }

  async untick(projectId: string, itemId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.checks.manager).getRepository(ProjectStageCheck).delete({ projectId, itemId });
  }

  async skip({ projectId, itemId, actorId, reason }: StageMark & { reason: string | null }, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.skipRows.manager).getRepository(ProjectStageSkip).upsert({ projectId, itemId, reason, skippedBy: actorId }, ['projectId', 'itemId']);
  }

  async unskip(projectId: string, itemId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.skipRows.manager).getRepository(ProjectStageSkip).delete({ projectId, itemId });
  }

  async addExtra(projectId: string, data: ExtraItemWrite, tx: TransactionContext): Promise<string> {
    return (await managerOf(tx, this.extraRows.manager).getRepository(ProjectStageExtraItem).save({ projectId, ...data })).id;
  }

  async updateExtra(itemId: string, data: ExtraItemWrite, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.extraRows.manager).getRepository(ProjectStageExtraItem).update({ id: itemId }, data);
  }

  async removeExtra(projectId: string, itemId: string, tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.extraRows.manager);
    await manager.getRepository(ProjectStageCheck).delete({ projectId, itemId });
    await manager.getRepository(ProjectStageSkip).delete({ projectId, itemId });
    await manager.getRepository(ProjectStageExtraItem).delete({ id: itemId, projectId });
  }
}
