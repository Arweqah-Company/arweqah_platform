import { Injectable, Logger } from '@nestjs/common';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { PROJECT_ROLE_SEED } from '../../../../database/seeds/data/project-roles.data';
import { ProjectRoleRepository } from '../../domain/contracts/project-role.repository';

/** Fills the roles with the owner's eight the first time (idempotent: nothing happens once the table has rows). */
@Injectable()
export class ProjectRolesDefaultsService {
  private readonly logger = new Logger('Seed');

  constructor(private readonly repo: ProjectRoleRepository, private readonly tx: TransactionRunner) {}

  async ensure(): Promise<void> {
    if ((await this.repo.count()) > 0) return;
    // One transaction per role on purpose: `created_at` is the order of the list, and rows of one transaction share the same `now()`.
    for (const name of PROJECT_ROLE_SEED) await this.tx.run((tx) => this.repo.insert(name, true, tx));
    this.logger.log(`Project roles created: ${PROJECT_ROLE_SEED.length}`);
  }
}
