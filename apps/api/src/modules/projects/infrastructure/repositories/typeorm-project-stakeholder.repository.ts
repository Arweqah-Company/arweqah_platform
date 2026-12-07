import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import type { StakeholderAccess } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { likeContains } from '../../../../common/infrastructure/sql-like';
import { ProjectStakeholderRepository, type DeletedRow } from '../../domain/contracts/project-stakeholder.repository';
import { ProjectPortalSession } from '../../domain/entities/project-owner-link.entities';
import { ProjectStakeholder, ProjectStakeholderAccess } from '../../domain/entities/project-stakeholder.entities';
import type { AccessChange, StakeholderView, StakeholderWrite } from '../../domain/types/project-stakeholder.types';

const toView = (s: ProjectStakeholder, a: ProjectStakeholderAccess | undefined): StakeholderView => ({ id: s.id, projectId: s.projectId, name: s.name, email: s.email, phone: s.phone, access: (a?.status as StakeholderAccess | undefined) ?? 'none', lastLoginAt: a?.lastLoginAt ?? null, lockedUntil: a?.lockedUntil ?? null, createdAt: s.createdAt });

const toDeleted = (s: ProjectStakeholder): DeletedRow => ({ id: s.id, name: s.name, email: s.email, deletedBy: s.deletedBy, deletedAt: s.deletedAt as Date });

@Injectable()
export class TypeOrmProjectStakeholderRepository extends ProjectStakeholderRepository {
  constructor(
    @InjectRepository(ProjectStakeholder) private readonly repo: Repository<ProjectStakeholder>,
    @InjectRepository(ProjectStakeholderAccess) private readonly accessRepo: Repository<ProjectStakeholderAccess>,
  ) {
    super();
  }

  async list(projectId: string, filter: { q?: string; access?: StakeholderAccess }): Promise<StakeholderView[]> {
    const query = this.repo.createQueryBuilder('s').where('s.project_id = :projectId', { projectId }).orderBy('s.created_at', 'ASC');
    if (filter.q) query.andWhere("(s.name ILIKE :q ESCAPE '\\' OR s.email ILIKE :q ESCAPE '\\' OR s.phone ILIKE :q ESCAPE '\\')", { q: likeContains(filter.q) });
    const rows = await query.getMany();
    const access = new Map((rows.length ? await this.accessRepo.findBy({ stakeholderId: In(rows.map((r) => r.id)) }) : []).map((a) => [a.stakeholderId, a]));
    const views = rows.map((s) => toView(s, access.get(s.id)));
    return filter.access ? views.filter((v) => v.access === filter.access) : views;
  }

  async find(projectId: string, id: string): Promise<StakeholderView | null> {
    const found = await this.repo.findOneBy({ id, projectId });
    return found ? toView(found, (await this.accessRepo.findOneBy({ stakeholderId: id })) ?? undefined) : null;
  }

  async emailTaken(projectId: string, email: string, exceptId?: string): Promise<boolean> {
    const query = this.repo.createQueryBuilder('s').where('s.project_id = :projectId AND lower(s.email) = lower(:email)', { projectId, email });
    if (exceptId) query.andWhere('s.id <> :exceptId', { exceptId });
    return (await query.getCount()) > 0;
  }

  async insert(projectId: string, data: StakeholderWrite, tx: TransactionContext): Promise<string> {
    return (await managerOf(tx, this.repo.manager).getRepository(ProjectStakeholder).save({ projectId, ...data })).id;
  }

  async update(id: string, data: StakeholderWrite, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectStakeholder).update({ id }, data);
  }

  async softDelete(id: string, actorId: string, tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.update(ProjectStakeholder, { id }, { deletedBy: actorId });
    await manager.softDelete(ProjectStakeholder, id);
  }

  async deleted(projectId: string): Promise<DeletedRow[]> {
    const rows = await this.repo.find({ where: { projectId, deletedAt: Not(IsNull()) }, withDeleted: true, order: { deletedAt: 'DESC' } });
    return rows.map(toDeleted);
  }

  async findDeleted(projectId: string, id: string): Promise<DeletedRow | null> {
    const row = await this.repo.findOne({ where: { id, projectId, deletedAt: Not(IsNull()) }, withDeleted: true });
    return row ? toDeleted(row) : null;
  }

  async restore(id: string, tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.restore(ProjectStakeholder, id);
    await manager.update(ProjectStakeholder, { id }, { deletedBy: null });
  }

  async setAccess({ stakeholderId, actorId, status, passwordHash }: AccessChange, tx: TransactionContext): Promise<void> {
    const now = new Date();
    const fresh = { failedCount: 0, lockedUntil: null };
    const row = status === 'on' ? { stakeholderId, status, passwordHash, grantedBy: actorId, grantedAt: now, revokedBy: null, revokedAt: null, ...fresh } : { stakeholderId, status, passwordHash: null, revokedBy: actorId, revokedAt: now, ...fresh };
    const manager = managerOf(tx, this.repo.manager);
    await manager.getRepository(ProjectStakeholderAccess).upsert(row, ['stakeholderId']);
    // A new password or a withdrawn access ends every session the person has on the owner link.
    await manager.delete(ProjectPortalSession, { stakeholderId });
  }
}
