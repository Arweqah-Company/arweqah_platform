import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectActivityRepository } from '../../domain/contracts/project-activity.repository';
import { ProjectActivity } from '../../domain/entities/project-activity.entity';
import type { ProjectActivityEntry, ProjectActivityView } from '../../domain/types/project-team.types';

@Injectable()
export class TypeOrmProjectActivityRepository extends ProjectActivityRepository {
  constructor(@InjectRepository(ProjectActivity) private readonly repo: Repository<ProjectActivity>) {
    super();
  }

  async add(entry: ProjectActivityEntry, tx?: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectActivity).insert(entry);
  }

  async list(projectId: string): Promise<ProjectActivityView[]> {
    const rows = await this.repo.find({ where: { projectId }, order: { createdAt: 'DESC' }, take: 500 });
    return rows.map((r) => ({ id: r.id, actorUserId: r.actorUserId, action: r.action, params: r.params, at: r.createdAt }));
  }
}
