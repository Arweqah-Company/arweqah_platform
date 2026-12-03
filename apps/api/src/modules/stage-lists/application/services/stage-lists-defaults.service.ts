import { Injectable, Logger } from '@nestjs/common';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { STAGE_LIST_SEED } from '../../../../database/seeds/data/stage-lists.data';
import { StageListRepository } from '../../domain/contracts/stage-list.repository';

/** Fills the five stage lists with the default items the first time (idempotent: nothing happens once the table has rows). */
@Injectable()
export class StageListsDefaultsService {
  private readonly logger = new Logger('Seed');

  constructor(private readonly repo: StageListRepository, private readonly tx: TransactionRunner) {}

  async ensure(): Promise<void> {
    if ((await this.repo.count()) > 0) return;
    await this.tx.run(async (tx) => {
      for (const item of STAGE_LIST_SEED) await this.repo.insert(item, tx);
    });
    this.logger.log(`Stage-list items created: ${STAGE_LIST_SEED.length}`);
  }
}
