import { Injectable } from '@nestjs/common';
import { projectKeyOf, type StakeholderDto, type StakeholderInput, type StakeholderPasswordDto, type StakeholdersQuery } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { ProjectPortalRepository } from '../../domain/contracts/project-portal.repository';
import { ProjectStakeholderRepository } from '../../domain/contracts/project-stakeholder.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { StakeholderAccessStateError, StakeholderEmailTakenError } from '../../domain/errors/project.errors';
import type { StakeholderView } from '../../domain/types/project-stakeholder.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectActivityService } from './project-activity.service';
import { hashPortalPassword, newPortalPassword } from './stakeholder-password';

const KEY = { view: projectKeyOf('stake', 'view'), create: projectKeyOf('stake', 'create'), edit: projectKeyOf('stake', 'edit'), delete: projectKeyOf('stake', 'delete'), grant: projectKeyOf('stake', 'grant'), revoke: projectKeyOf('stake', 'revoke'), regen: projectKeyOf('stake', 'regen') };

const toDto = (s: StakeholderView): StakeholderDto => ({ id: s.id, name: s.name, email: s.email, phone: s.phone, access: s.access, lastLoginAt: s.lastLoginAt ? s.lastLoginAt.toISOString() : null, locked: !!s.lockedUntil && s.lockedUntil > new Date() });

/** The people of the owner party in a project: add, edit, delete, and grant, withdraw or regenerate their access (a password shown once, stored only as a hash). Every route is decided by the caller's team role in this project. */
@Injectable()
export class ProjectStakeholdersService {
  constructor(
    private readonly repo: ProjectStakeholderRepository,
    private readonly projects: ProjectRepository,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
    private readonly portal: ProjectPortalRepository,
  ) {}

  async list(projectId: string, query: StakeholdersQuery, actorId: string): Promise<StakeholderDto[]> {
    await this.access.guard(projectId, actorId, KEY.view);
    return (await this.repo.list(projectId, query)).map(toDto);
  }

  async create(projectId: string, input: StakeholderInput, actorId: string): Promise<StakeholderDto> {
    await this.access.guard(projectId, actorId, KEY.create);
    return this.add(projectId, input, actorId);
  }

  /** The work of adding, for the stakeholders page and for the records page (each guards its own key before calling). */
  async add(projectId: string, input: StakeholderInput, actorId: string): Promise<StakeholderDto> {
    if (await this.repo.emailTaken(projectId, input.email)) throw new StakeholderEmailTakenError();
    const id = await this.tx.run(async (tx) => {
      const created = await this.repo.insert(projectId, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.stakeholderAdded, params: { name: input.name } }, tx);
      return created;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.stakeholderAdded, projectId, { stakeholderId: id });
    return toDto(await this.require(projectId, id));
  }

  async update(projectId: string, id: string, input: StakeholderInput, actorId: string): Promise<StakeholderDto> {
    await this.access.guard(projectId, actorId, KEY.edit);
    return this.change(projectId, id, input, actorId);
  }

  async change(projectId: string, id: string, input: StakeholderInput, actorId: string): Promise<StakeholderDto> {
    await this.require(projectId, id);
    if (await this.repo.emailTaken(projectId, input.email, id)) throw new StakeholderEmailTakenError();
    await this.tx.run(async (tx) => {
      await this.repo.update(id, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.stakeholderChanged, params: { name: input.name } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.stakeholderChanged, projectId, { stakeholderId: id });
    return toDto(await this.require(projectId, id));
  }

  async remove(projectId: string, id: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.delete);
    await this.drop(projectId, id, actorId);
  }

  async drop(projectId: string, id: string, actorId: string): Promise<void> {
    const found = await this.require(projectId, id);
    await this.tx.run(async (tx) => {
      await this.repo.softDelete(id, actorId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.stakeholderDeleted, params: { name: found.name } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.stakeholderDeleted, projectId, { stakeholderId: id });
  }

  /** Grants access (or restores it after it was withdrawn): a new password, shown once. */
  async grant(projectId: string, id: string, actorId: string): Promise<StakeholderPasswordDto> {
    await this.access.guard(projectId, actorId, KEY.grant);
    const found = await this.require(projectId, id);
    if (found.access === 'on') throw new StakeholderAccessStateError('The person already has access');
    return this.setPassword(projectId, found, actorId, { action: PROJECT_LOG.accessGranted, audit: PROJECT_AUDIT.stakeholderGranted });
  }

  async regenerate(projectId: string, id: string, actorId: string): Promise<StakeholderPasswordDto> {
    await this.access.guard(projectId, actorId, KEY.regen);
    const found = await this.require(projectId, id);
    if (found.access !== 'on') throw new StakeholderAccessStateError('Only a person with access has a password to regenerate');
    return this.setPassword(projectId, found, actorId, { action: PROJECT_LOG.passwordRegenerated, audit: PROJECT_AUDIT.stakeholderRegenerated });
  }

  /** Opens the sign-in lock of a person before it ends by itself (whoever may grant access may do this). */
  async unlock(projectId: string, id: string, actorId: string): Promise<StakeholderDto> {
    await this.access.guard(projectId, actorId, KEY.grant);
    const found = await this.require(projectId, id);
    await this.portal.unlock(id);
    await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.stakeholderUnlocked, params: { name: found.name } });
    this.auditor.emit(actorId, PROJECT_AUDIT.stakeholderUnlocked, projectId, { stakeholderId: id });
    return toDto(found);
  }

  /** For the invitation e-mail (its own key decides who may send it): a new password for the person, giving them access first if they had none. The clear password is returned once, to be sent. */
  async issuePassword(projectId: string, id: string, actorId: string): Promise<{ name: string; email: string; password: string }> {
    const found = await this.require(projectId, id);
    const names = found.access === 'on' ? { action: PROJECT_LOG.passwordRegenerated, audit: PROJECT_AUDIT.stakeholderRegenerated } : { action: PROJECT_LOG.accessGranted, audit: PROJECT_AUDIT.stakeholderGranted };
    const { password } = await this.setPassword(projectId, found, actorId, names);
    return { name: found.name, email: found.email, password };
  }

  async revoke(projectId: string, id: string, actorId: string): Promise<StakeholderDto> {
    await this.access.guard(projectId, actorId, KEY.revoke);
    const found = await this.require(projectId, id);
    if (found.access !== 'on') throw new StakeholderAccessStateError('Only a person with access can have it withdrawn');
    await this.tx.run(async (tx) => {
      await this.repo.setAccess({ stakeholderId: id, actorId, status: 'off', passwordHash: null }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.accessRevoked, params: { name: found.name } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.stakeholderRevoked, projectId, { stakeholderId: id });
    return toDto(await this.require(projectId, id));
  }

  private async setPassword(projectId: string, found: StakeholderView, actorId: string, names: { action: string; audit: string }): Promise<StakeholderPasswordDto> {
    const password = newPortalPassword();
    const passwordHash = await hashPortalPassword(password);
    await this.tx.run(async (tx) => {
      await this.repo.setAccess({ stakeholderId: found.id, actorId, status: 'on', passwordHash }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: names.action, params: { name: found.name } }, tx);
    });
    this.auditor.emit(actorId, names.audit, projectId, { stakeholderId: found.id });
    return { stakeholder: toDto(await this.require(projectId, found.id)), password };
  }


  private async require(projectId: string, id: string): Promise<StakeholderView> {
    const found = await this.repo.find(projectId, id);
    if (!found) throw new NotFoundError('ProjectStakeholder', id);
    return found;
  }

}
