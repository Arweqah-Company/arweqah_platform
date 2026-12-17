import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectMember } from '../../domain/entities/project-member.entity';
import type { ProjectMemberView } from '../../domain/types/project-team.types';

const toView = (m: ProjectMember): ProjectMemberView => ({ id: m.id, projectId: m.projectId, userId: m.userId, roleId: m.roleId, startsOn: m.startsOn });

@Injectable()
export class TypeOrmProjectMemberRepository extends ProjectMemberRepository {
  constructor(@InjectRepository(ProjectMember) private readonly repo: Repository<ProjectMember>) {
    super();
  }

  async list(projectId: string): Promise<ProjectMemberView[]> {
    return (await this.repo.find({ where: { projectId }, order: { startsOn: 'ASC', createdAt: 'ASC' } })).map(toView);
  }

  async find(projectId: string, memberId: string): Promise<ProjectMemberView | null> {
    const found = await this.repo.findOneBy({ id: memberId, projectId });
    return found ? toView(found) : null;
  }

  async findByUser(projectId: string, userId: string): Promise<ProjectMemberView | null> {
    const found = await this.repo.findOneBy({ projectId, userId });
    return found ? toView(found) : null;
  }

  async insert(projectId: string, data: { userId: string; roleId: string; startsOn: string }, tx: TransactionContext): Promise<string> {
    const saved = await managerOf(tx, this.repo.manager).getRepository(ProjectMember).save({ projectId, ...data });
    return saved.id;
  }

  async update(memberId: string, data: { roleId: string; startsOn: string }, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectMember).update({ id: memberId }, data);
  }

  async remove(memberId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectMember).delete({ id: memberId });
  }

  async projectIdsOf(userId: string): Promise<string[]> {
    return (await this.repo.find({ where: { userId }, select: { projectId: true } })).map((m) => m.projectId);
  }

  async roleIdsOf(userId: string): Promise<string[]> {
    return [...new Set((await this.repo.find({ where: { userId }, select: { roleId: true } })).map((m) => m.roleId))];
  }

  countByRole(roleId: string): Promise<number> {
    return this.repo.countBy({ roleId });
  }
}
