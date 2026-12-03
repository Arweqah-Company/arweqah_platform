import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { ExpenseLevel } from '@arweqah-platform/shared';
import { Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ExpenseItemRepository } from '../../domain/contracts/expense-item.repository';
import { ExpenseCategory } from '../../domain/entities/expense-category.entity';
import type { ExpenseNode, ExpenseNodeWrite } from '../../domain/types/expense-item.types';

const toNode = (c: ExpenseCategory): ExpenseNode => ({ id: c.id, parentId: c.parentId, level: c.level as ExpenseLevel, name: c.name, code: c.code, seq: c.seq });

@Injectable()
export class TypeOrmExpenseItemRepository extends ExpenseItemRepository {
  constructor(@InjectRepository(ExpenseCategory) private readonly repo: Repository<ExpenseCategory>) {
    super();
  }

  async listAll(): Promise<ExpenseNode[]> {
    return (await this.repo.find()).map(toNode);
  }

  async find(id: string): Promise<ExpenseNode | null> {
    const found = await this.repo.findOneBy({ id });
    return found ? toNode(found) : null;
  }

  async nameTaken(parentId: string | null, name: string, exceptId?: string): Promise<boolean> {
    const query = this.repo.createQueryBuilder('c').where('lower(btrim(c.name)) = lower(btrim(:name))', { name });
    if (parentId === null) query.andWhere('c.parent_id IS NULL');
    else query.andWhere('c.parent_id = :parentId', { parentId });
    if (exceptId) query.andWhere('c.id <> :exceptId', { exceptId });
    return (await query.getCount()) > 0;
  }

  /** One statement takes the next position among the siblings and builds the code from the parent's (deleted rows keep theirs); a clash of two parallel inserts fails on the unique code. */
  async insert(data: ExpenseNodeWrite, tx: TransactionContext): Promise<string> {
    const rows: { id: string }[] = await managerOf(tx, this.repo.manager).query(
      `INSERT INTO expense_categories (parent_id, level, name, seq, code)
       SELECT $1::uuid, $2::smallint, $3, n.seq,
              CASE WHEN $1::uuid IS NULL THEN n.seq::text ELSE (SELECT code FROM expense_categories WHERE id = $1::uuid) || '.' || n.seq END
       FROM (SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM expense_categories WHERE parent_id IS NOT DISTINCT FROM $1::uuid) n
       RETURNING id`,
      [data.parentId, data.level, data.name],
    );
    return (rows[0] as { id: string }).id;
  }

  async rename(id: string, name: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ExpenseCategory).update({ id }, { name });
  }

  async softDelete(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ExpenseCategory).softDelete({ id });
  }

  childrenCount(id: string): Promise<number> {
    return this.repo.countBy({ parentId: id });
  }

  count(): Promise<number> {
    return this.repo.count();
  }
}
