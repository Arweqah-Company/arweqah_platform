import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectRoleRepository } from '../../domain/contracts/project-role.repository';
import { ProjectRole, ProjectRoleKey } from '../../domain/entities/project-role.entity';
import type { ProjectRoleView } from '../../domain/types/project-role.types';

@Injectable()
export class TypeOrmProjectRoleRepository extends ProjectRoleRepository {
  constructor(
    @InjectRepository(ProjectRole) private readonly repo: Repository<ProjectRole>,
    @InjectRepository(ProjectRoleKey) private readonly keys: Repository<ProjectRoleKey>,
  ) {
    super();
  }

  async list(): Promise<ProjectRoleView[]> {
    const roles = await this.repo.find({ order: { isSystem: 'DESC', createdAt: 'ASC', name: 'ASC' } });
    const keys = await this.keys.find();
    return roles.map((r) => this.toView(r, keys));
  }

  async find(id: string): Promise<ProjectRoleView | null> {
    const found = await this.repo.findOneBy({ id });
    return found ? this.toView(found, await this.keys.findBy({ roleId: id })) : null;
  }

  async nameTaken(name: string, exceptId?: string): Promise<boolean> {
    const query = this.repo.createQueryBuilder('r').where('lower(btrim(r.name)) = lower(btrim(:name))', { name });
    if (exceptId) query.andWhere('r.id <> :exceptId', { exceptId });
    return (await query.getCount()) > 0;
  }

  async insert(name: string, isSystem: boolean, tx: TransactionContext): Promise<string> {
    const saved = await managerOf(tx, this.repo.manager).getRepository(ProjectRole).save({ name, isSystem });
    return saved.id;
  }

  async rename(id: string, name: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectRole).update({ id }, { name });
  }

  async setKeys(id: string, keys: string[], tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.getRepository(ProjectRoleKey).delete({ roleId: id });
    if (keys.length > 0) await manager.getRepository(ProjectRoleKey).insert(keys.map((permissionKey) => ({ roleId: id, permissionKey })));
  }

  async softDelete(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectRole).softDelete({ id });
  }

  count(): Promise<number> {
    return this.repo.count();
  }

  private toView(role: ProjectRole, keys: ProjectRoleKey[]): ProjectRoleView {
    return { id: role.id, name: role.name, isSystem: role.isSystem, keys: keys.filter((k) => k.roleId === role.id).map((k) => k.permissionKey) };
  }
}
