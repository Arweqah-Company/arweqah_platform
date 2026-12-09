import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectPortalRepository } from '../../domain/contracts/project-portal.repository';
import { ProjectOwnerLink, ProjectPortalAction, ProjectPortalRead, ProjectPortalSession } from '../../domain/entities/project-owner-link.entities';
import { ProjectStakeholder, ProjectStakeholderAccess } from '../../domain/entities/project-stakeholder.entities';
import type { OwnerLinkView } from '../../domain/types/project-owner-link.types';
import type { PortalActionView, PortalActionWrite, PortalPerson, PortalSessionView, PortalSessionWrite } from '../../domain/types/project-portal.types';

const toLink = (l: ProjectOwnerLink): OwnerLinkView => ({ projectId: l.projectId, status: l.status === 'disabled' ? 'disabled' : 'active', expiresAt: l.expiresAt, allowRequests: l.allowRequests, notifyEmail: l.notifyEmail, createdBy: l.createdBy, issuedAt: l.issuedAt, tokenCipher: l.tokenCipher });

const toPerson = (s: ProjectStakeholder, a: ProjectStakeholderAccess | null): PortalPerson => ({ stakeholderId: s.id, projectId: s.projectId, name: s.name, email: s.email, access: a?.status === 'on' ? 'on' : 'off', passwordHash: a?.passwordHash ?? null, lockedUntil: a?.lockedUntil ?? null });

@Injectable()
export class TypeOrmProjectPortalRepository extends ProjectPortalRepository {
  constructor(
    @InjectRepository(ProjectOwnerLink) private readonly links: Repository<ProjectOwnerLink>,
    @InjectRepository(ProjectStakeholder) private readonly people: Repository<ProjectStakeholder>,
    @InjectRepository(ProjectStakeholderAccess) private readonly access: Repository<ProjectStakeholderAccess>,
    @InjectRepository(ProjectPortalSession) private readonly sessions: Repository<ProjectPortalSession>,
    @InjectRepository(ProjectPortalAction) private readonly done: Repository<ProjectPortalAction>,
    @InjectRepository(ProjectPortalRead) private readonly reads: Repository<ProjectPortalRead>,
  ) {
    super();
  }

  async linkOfToken(tokenHash: string): Promise<OwnerLinkView | null> {
    const found = await this.links.findOneBy({ tokenHash });
    return found ? toLink(found) : null;
  }

  async personByEmail(projectId: string, email: string): Promise<PortalPerson | null> {
    const found = await this.people.createQueryBuilder('s').where('s.project_id = :projectId AND lower(s.email) = lower(:email)', { projectId, email }).getOne();
    return found ? toPerson(found, await this.access.findOneBy({ stakeholderId: found.id })) : null;
  }

  async person(projectId: string, stakeholderId: string): Promise<PortalPerson | null> {
    const found = await this.people.findOneBy({ id: stakeholderId, projectId });
    return found ? toPerson(found, await this.access.findOneBy({ stakeholderId })) : null;
  }

  async registerFailure(stakeholderId: string, max: number, lockUntil: Date, now: Date): Promise<Date | null> {
    return this.access.manager.transaction(async (manager) => {
      const row = await manager.findOne(ProjectStakeholderAccess, { where: { stakeholderId }, lock: { mode: 'pessimistic_write' } });
      if (!row) return null;
      const lockEnded = row.lockedUntil !== null && row.lockedUntil <= now;
      const count = (lockEnded ? 0 : row.failedCount) + 1;
      const lockedUntil = count >= max ? lockUntil : lockEnded ? null : row.lockedUntil;
      await manager.update(ProjectStakeholderAccess, { stakeholderId }, { failedCount: count, lockedUntil });
      return lockedUntil;
    });
  }

  async registerSuccess(stakeholderId: string, now: Date): Promise<void> {
    await this.access.update({ stakeholderId }, { failedCount: 0, lockedUntil: null, lastLoginAt: now });
  }

  async unlock(stakeholderId: string): Promise<void> {
    await this.access.update({ stakeholderId }, { failedCount: 0, lockedUntil: null });
  }

  async createSession(data: PortalSessionWrite): Promise<void> {
    await this.sessions.insert(data);
  }

  async session(id: string): Promise<PortalSessionView | null> {
    const found = await this.sessions.findOneBy({ id });
    return found ? { id: found.id, projectId: found.projectId, stakeholderId: found.stakeholderId, lastSeenAt: found.lastSeenAt, expiresAt: found.expiresAt } : null;
  }

  async touchSession(id: string, now: Date): Promise<void> {
    await this.sessions.update({ id }, { lastSeenAt: now });
  }

  async endSession(id: string): Promise<void> {
    await this.sessions.delete({ id });
  }

  async addAction(data: PortalActionWrite, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.done.manager).insert(ProjectPortalAction, data);
  }

  async readsOf(stakeholderId: string): Promise<Map<string, Date>> {
    return new Map((await this.reads.findBy({ stakeholderId })).map((r) => [r.requestId, r.readAt]));
  }

  async markRead(stakeholderId: string, requestId: string, at: Date): Promise<void> {
    await this.reads.upsert({ stakeholderId, requestId, readAt: at }, ['stakeholderId', 'requestId']);
  }

  async actions(projectId: string): Promise<PortalActionView[]> {
    const rows = await this.done.find({ where: { projectId }, order: { createdAt: 'DESC' } });
    return rows.map((r) => ({ id: r.id, projectId: r.projectId, stakeholderId: r.stakeholderId, name: r.name, email: r.email, action: r.action, targetKind: r.targetKind as PortalActionWrite['targetKind'], targetId: r.targetId, payload: r.payload, ip: r.ip, userAgent: r.userAgent, createdAt: r.createdAt }));
  }
}
