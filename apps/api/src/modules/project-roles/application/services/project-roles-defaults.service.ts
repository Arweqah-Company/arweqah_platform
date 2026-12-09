import { Injectable, Logger } from '@nestjs/common';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { PROJECT_ROLE_SEED } from '../../../../database/seeds/data/project-roles.data';
import { PROJECT_ROLE_DEFAULT_KEYS } from '../../domain/rules/project-role-default-keys';
import { ProjectRoleRepository } from '../../domain/contracts/project-role.repository';

/** Fills the roles with the owner's eight the first time, and each with its default keys while it has none (idempotent). */
@Injectable()
export class ProjectRolesDefaultsService {
  private readonly logger = new Logger('Seed');

  constructor(private readonly repo: ProjectRoleRepository, private readonly tx: TransactionRunner) {}

  async ensure(): Promise<void> {
    if ((await this.repo.count()) === 0) {
      // One transaction per role on purpose: `created_at` is the order of the list, and rows of one transaction share the same `now()`.
      for (const name of PROJECT_ROLE_SEED) await this.tx.run((tx) => this.repo.insert(name, true, tx));
      this.logger.log(`Project roles created: ${PROJECT_ROLE_SEED.length}`);
    }
    await this.ensureKeys();
  }

  /** Gives each seeded role its default keys while it has none (the seeded roles come first in the list, in the order of the seed). */
  private async ensureKeys(): Promise<void> {
    const seeded = (await this.repo.list()).filter((r) => r.isSystem);
    for (const [index, role] of seeded.entries()) {
      const keys = PROJECT_ROLE_DEFAULT_KEYS[index];
      if (role.keys.length === 0 && keys) await this.tx.run((tx) => this.repo.setKeys(role.id, keys, tx));
    }
  }
}
