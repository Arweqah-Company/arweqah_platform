import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectContract } from '../../domain/entities/project-contract.entity';
import type { ProjectContractView, ProjectContractWrite, ProjectOurRole } from '../../domain/types/project.types';

const toView = (c: ProjectContract): ProjectContractView => ({ projectId: c.projectId, contractNo: c.contractNo, signedOn: c.signedOn, value: Number(c.value), vatPercent: Number(c.vatPercent), party: c.party, ourRole: c.ourRole as ProjectOurRole });

@Injectable()
export class TypeOrmProjectContractRepository extends ProjectContractRepository {
  constructor(@InjectRepository(ProjectContract) private readonly repo: Repository<ProjectContract>) {
    super();
  }

  async byProjects(projectIds: string[]): Promise<Map<string, ProjectContractView>> {
    if (projectIds.length === 0) return new Map();
    const rows = await this.repo.find({ where: { projectId: In(projectIds) } });
    return new Map(rows.map((r) => [r.projectId, toView(r)]));
  }

  async save(projectId: string, data: ProjectContractWrite, tx: TransactionContext): Promise<void> {
    const row = { projectId, ...data, value: String(data.value), vatPercent: String(data.vatPercent) };
    await managerOf(tx, this.repo.manager).upsert(ProjectContract, row, ['projectId']);
  }
}
