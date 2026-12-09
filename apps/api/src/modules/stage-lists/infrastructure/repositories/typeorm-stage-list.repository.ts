import type { StageLinkKind } from '@arweqah-platform/shared';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { StageListRepository } from '../../domain/contracts/stage-list.repository';
import { StageTemplate } from '../../domain/entities/stage-template.entity';
import type { StageItemView, StageItemWrite } from '../../domain/types/stage-list.types';

const toView = (t: StageTemplate): StageItemView => ({ id: t.id, stage: t.stage, name: t.name, linkKind: t.linkKind as StageLinkKind, linkRef: t.linkRef });

@Injectable()
export class TypeOrmStageListRepository extends StageListRepository {
  constructor(@InjectRepository(StageTemplate) private readonly repo: Repository<StageTemplate>) {
    super();
  }

  async list(): Promise<StageItemView[]> {
    return (await this.repo.find({ order: { stage: 'ASC', seq: 'ASC', createdAt: 'ASC' } })).map(toView);
  }

  async find(id: string): Promise<StageItemView | null> {
    const found = await this.repo.findOneBy({ id });
    return found ? toView(found) : null;
  }

  async nameTaken(stage: number, name: string, exceptId?: string): Promise<boolean> {
    const query = this.repo.createQueryBuilder('t').where('t.stage = :stage AND lower(btrim(t.name)) = lower(btrim(:name))', { stage, name });
    if (exceptId) query.andWhere('t.id <> :exceptId', { exceptId });
    return (await query.getCount()) > 0;
  }

  async insert(data: StageItemWrite, tx: TransactionContext): Promise<string> {
    const manager = managerOf(tx, this.repo.manager);
    const last = await manager.getRepository(StageTemplate).createQueryBuilder('t').where('t.stage = :stage', { stage: data.stage }).select('COALESCE(MAX(t.seq), 0)', 'max').getRawOne<{ max: string }>();
    const saved = await manager.getRepository(StageTemplate).save({ stage: data.stage, name: data.name, linkKind: data.linkKind, linkRef: data.linkRef, seq: Number(last?.max ?? 0) + 1 });
    return saved.id;
  }

  async update(id: string, data: StageItemWrite, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(StageTemplate).update({ id }, { stage: data.stage, name: data.name, linkKind: data.linkKind, linkRef: data.linkRef });
  }

  async softDelete(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(StageTemplate).softDelete({ id });
  }

  count(): Promise<number> {
    return this.repo.count();
  }
}
