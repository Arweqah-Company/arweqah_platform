import { Injectable } from '@nestjs/common';
import type { ProjectActivityDto } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ProjectActivityRepository } from '../../domain/contracts/project-activity.repository';
import type { ProjectActivityEntry } from '../../domain/types/project-team.types';

/** The project log: every event on a project is written here (who, what, when) and read newest first. */
@Injectable()
export class ProjectActivityService {
  constructor(private readonly repo: ProjectActivityRepository, private readonly people: PeopleLookupService) {}

  record(entry: ProjectActivityEntry, tx?: TransactionContext): Promise<void> {
    return this.repo.add(entry, tx);
  }

  async list(projectId: string): Promise<ProjectActivityDto[]> {
    const rows = await this.repo.list(projectId);
    const names = await this.people.describe(rows.flatMap((r) => (r.actorUserId ? [r.actorUserId] : [])));
    return rows.map((r) => {
      const actor = r.actorUserId ? names.get(r.actorUserId) : undefined;
      return { id: r.id, actorNameAr: actor?.nameAr ?? null, actorNameEn: actor?.nameEn ?? null, action: r.action, params: r.params, at: r.at.toISOString() };
    });
  }
}
