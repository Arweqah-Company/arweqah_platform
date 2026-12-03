import { Injectable, Logger } from '@nestjs/common';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { EXPENSE_SEED } from '../../../../database/seeds/data/expense-categories.data';
import { ExpenseItemRepository } from '../../domain/contracts/expense-item.repository';

/** Fills the catalog with the owner's file (3 stamps, their groups and items) the first time (idempotent: nothing happens once the catalog has rows). */
@Injectable()
export class ExpenseItemsDefaultsService {
  private readonly logger = new Logger('Seed');

  constructor(private readonly repo: ExpenseItemRepository, private readonly tx: TransactionRunner) {}

  async ensure(): Promise<void> {
    if ((await this.repo.count()) > 0) return;
    await this.tx.run(async (tx) => {
      for (const stamp of EXPENSE_SEED) await this.insertStamp(stamp, tx);
    });
    this.logger.log(`Expense catalog created: ${EXPENSE_SEED.length} stamps`);
  }

  private async insertStamp(stamp: (typeof EXPENSE_SEED)[number], tx: TransactionContext): Promise<void> {
    const stampId = await this.repo.insert({ parentId: null, level: 1, name: stamp.name }, tx);
    for (const group of stamp.groups) {
      const groupId = await this.repo.insert({ parentId: stampId, level: 2, name: group.name }, tx);
      for (const item of group.items) await this.repo.insert({ parentId: groupId, level: 3, name: item }, tx);
    }
  }
}
