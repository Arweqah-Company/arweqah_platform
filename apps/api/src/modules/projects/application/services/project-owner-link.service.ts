import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OWNER_SHARE_AVAILABLE, OWNER_SHARE_SECTIONS, projectKeyOf, type OwnerLinkDto, type OwnerLinkSettingsInput, type OwnerLinkStatus, type OwnerSharesDto, type OwnerSharesInput } from '@arweqah-platform/shared';
import { FieldCipher } from '../../../../common/application/field-cipher';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { ProjectOwnerLinkRepository } from '../../domain/contracts/project-owner-link.repository';
import { ProjectStakeholderRepository } from '../../domain/contracts/project-stakeholder.repository';
import { OwnerLinkStateError, OwnerShareUnavailableError } from '../../domain/errors/project.errors';
import type { OwnerLinkView } from '../../domain/types/project-owner-link.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';

const KEY = { tab: projectKeyOf('psettings', 'tab_client'), link: projectKeyOf('psettings', 'client_link'), share: projectKeyOf('psettings', 'client_share'), allow: projectKeyOf('psettings', 'client_allow_requests'), notify: projectKeyOf('psettings', 'client_notify') };
const DEFAULT_DAYS = 90;
const DAY = 24 * 60 * 60 * 1000;

/** The day the link stops working: the end of that day in Riyadh (UTC+3). */
const endOfDay = (date: string): Date => new Date(`${date}T20:59:59.999Z`);
const dayOf = (at: Date): string => new Date(at.getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** The secret link of a project's owner party and what is shared through it: create, disable, settings and the shared sections. Every route is decided by the caller's team role in this project. */
@Injectable()
export class ProjectOwnerLinkService {
  constructor(
    private readonly repo: ProjectOwnerLinkRepository,
    private readonly stakeholders: ProjectStakeholderRepository,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
    private readonly cipher: FieldCipher,
    private readonly config: ConfigService,
  ) {}

  async get(projectId: string, actorId: string): Promise<OwnerLinkDto> {
    await this.access.guard(projectId, actorId, KEY.tab);
    return this.dto(projectId, await this.repo.find(projectId));
  }

  /** The address of the project's link while it works, else null; the caller has already checked its own key. */
  async activeUrl(projectId: string): Promise<string | null> {
    return (await this.dto(projectId, await this.repo.find(projectId))).url;
  }

  /** A new link (also after the old one was disabled or ran out): a new secret token, 90 days, the settings kept. */
  async create(projectId: string, actorId: string): Promise<OwnerLinkDto> {
    await this.access.guard(projectId, actorId, KEY.link);
    const current = await this.repo.find(projectId);
    if (current && this.statusOf(current) === 'active') throw new OwnerLinkStateError('The project already has an active link');
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + DEFAULT_DAYS * DAY);
    await this.tx.run(async (tx) => {
      await this.repo.upsert(projectId, { tokenHash: createHash('sha256').update(token).digest('hex'), tokenCipher: this.cipher.encrypt(token), expiresAt, createdBy: actorId }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.ownerLinkCreated, params: {} }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.ownerLinkCreated, projectId, {});
    return this.dto(projectId, await this.repo.find(projectId));
  }

  async disable(projectId: string, actorId: string): Promise<OwnerLinkDto> {
    await this.access.guard(projectId, actorId, KEY.link);
    const current = await this.repo.find(projectId);
    if (!current || this.statusOf(current) === 'disabled') throw new OwnerLinkStateError('There is no active link to disable');
    await this.tx.run(async (tx) => {
      await this.repo.disable(projectId, actorId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.ownerLinkDisabled, params: {} }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.ownerLinkDisabled, projectId, {});
    return this.dto(projectId, await this.repo.find(projectId));
  }

  /** Each field is decided by its own key: the day by «create and disable», the two switches by theirs. */
  async updateSettings(projectId: string, input: OwnerLinkSettingsInput, actorId: string): Promise<OwnerLinkDto> {
    await this.access.guard(projectId, actorId, KEY.tab);
    const current = await this.repo.find(projectId);
    if (!current) throw new OwnerLinkStateError('Create the link first');
    const expiresAt = endOfDay(input.expiresOn);
    if (input.allowRequests !== current.allowRequests) await this.access.guard(projectId, actorId, KEY.allow);
    if (input.notifyEmail !== current.notifyEmail) await this.access.guard(projectId, actorId, KEY.notify);
    if (dayOf(expiresAt) !== dayOf(current.expiresAt)) await this.access.guard(projectId, actorId, KEY.link);
    if (expiresAt.getTime() <= Date.now()) throw new OwnerLinkStateError('The expiry day must be in the future');
    await this.tx.run(async (tx) => {
      await this.repo.updateSettings(projectId, { allowRequests: input.allowRequests, notifyEmail: input.notifyEmail, expiresAt }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.ownerSettingsChanged, params: {} }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.ownerSettingsChanged, projectId, { allowRequests: input.allowRequests, notifyEmail: input.notifyEmail });
    return this.dto(projectId, await this.repo.find(projectId));
  }

  async shares(projectId: string, actorId: string): Promise<OwnerSharesDto> {
    await this.access.guard(projectId, actorId, KEY.tab);
    const shared = new Set(await this.repo.sharedSections(projectId));
    return { sections: OWNER_SHARE_SECTIONS.map((section) => ({ section, available: OWNER_SHARE_AVAILABLE.includes(section), shared: shared.has(section) })) };
  }

  /** Makes the shared sections exactly the given ones; a section whose tab is not built yet cannot be switched on. */
  async setShares(projectId: string, input: OwnerSharesInput, actorId: string): Promise<OwnerSharesDto> {
    await this.access.guard(projectId, actorId, KEY.share);
    const sections = [...new Set(input.sections)];
    const blocked = sections.find((s) => !OWNER_SHARE_AVAILABLE.includes(s));
    if (blocked) throw new OwnerShareUnavailableError(blocked);
    await this.tx.run(async (tx) => {
      await this.repo.replaceShares(projectId, sections, actorId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.ownerSharesChanged, params: { count: String(sections.length) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.ownerSharesChanged, projectId, { sections });
    return this.shares(projectId, actorId);
  }

  private statusOf(link: OwnerLinkView): OwnerLinkStatus {
    if (link.status === 'disabled') return 'disabled';
    return link.expiresAt.getTime() <= Date.now() ? 'expired' : 'active';
  }

  private async dto(projectId: string, link: OwnerLinkView | null): Promise<OwnerLinkDto> {
    if (!link) return { status: 'none', url: null, expiresOn: null, allowRequests: false, notifyEmail: false, accessCount: 0, createdAt: null };
    const people = await this.stakeholders.list(projectId, { access: 'on' });
    const status = this.statusOf(link);
    const url = status === 'active' ? `${this.config.get<string>('APP_URL')}/portal/${this.cipher.decrypt(link.tokenCipher)}` : null;
    return { status, url, expiresOn: dayOf(link.expiresAt), allowRequests: link.allowRequests, notifyEmail: link.notifyEmail, accessCount: people.length, createdAt: link.issuedAt.toISOString() };
  }
}
