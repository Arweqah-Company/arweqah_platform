import { createHash, randomBytes } from 'node:crypto';
import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import type { PortalMeDto, PortalLoginInput } from '@arweqah-platform/shared';
import { ClientsService } from '../../../clients/application/services/clients.service';
import { ProjectPortalRepository } from '../../domain/contracts/project-portal.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import type { OwnerLinkView } from '../../domain/types/project-owner-link.types';
import type { PortalPerson, PortalSessionView } from '../../domain/types/project-portal.types';
import { PROJECT_LOG } from '../messages/project.messages';
import { ProjectActivityService } from './project-activity.service';
import { PortalLoginThrottle } from './portal-login-throttle';
import { checkPortalPassword, hashPortalPassword } from './stakeholder-password';

const MAX_WRONG = 5;
const LOCK_MS = 15 * 60 * 1000;
const IDLE_MS = 30 * 60 * 1000;
const LIFE_MS = 12 * 60 * 60 * 1000;
const TOUCH_EVERY_MS = 60 * 1000;
const PER_ADDRESS = 30;
const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');
const isLive = (link: OwnerLinkView | null, now: Date): link is OwnerLinkView => !!link && link.status === 'active' && link.expiresAt > now;

/** A hash to compare against when the e-mail is unknown, so a wrong e-mail and a wrong password take the same time. */
let decoy: Promise<string> | null = null;
const decoyHash = (): Promise<string> => (decoy ??= hashPortalPassword('not-a-real-password'));

/** The owner party's sign-in: the link token plus a stakeholder's e-mail and password. Every failure looks the same from outside; five wrong passwords lock the person for 15 minutes; a session ends by idle time, by its own end, by a sign-out and when the person's access changes. */
@Injectable()
export class PortalAuthService {
  constructor(
    private readonly repo: ProjectPortalRepository,
    private readonly projects: ProjectRepository,
    private readonly clients: ClientsService,
    private readonly log: ProjectActivityService,
    private readonly throttle: PortalLoginThrottle,
  ) {}

  /** Signs a person in: returns the secret for the cookie, its life, and who they are. */
  async login(token: string, input: PortalLoginInput, from: { ip: string | null; userAgent: string | null }, now = new Date()): Promise<{ secret: string; maxAgeMs: number; me: PortalMeDto }> {
    if (!this.throttle.allow(`${sha256(token)}:${from.ip ?? '-'}`, PER_ADDRESS, now)) throw new HttpException('Too many attempts', HttpStatus.TOO_MANY_REQUESTS);
    const person = await this.signableOf(token, input.email, now);
    this.assertNotLocked(person, now);
    const right = await checkPortalPassword(input.password, person?.passwordHash ?? (await decoyHash()));
    if (!person || !right) return this.fail(person, now);
    await this.repo.registerSuccess(person.stakeholderId, now);
    return this.open(person, from, now);
  }

  /** The person behind a session cookie for this link, or a 401. */
  async authenticate(token: string, secret: string | undefined, now = new Date()): Promise<PortalMeDto & { projectId: string; stakeholderId: string; sessionId: string }> {
    const session = await this.liveSession(token, secret, now);
    const person = await this.repo.person(session.projectId, session.stakeholderId);
    if (!person || person.access !== 'on') throw new UnauthorizedException();
    if (now.getTime() - session.lastSeenAt.getTime() > TOUCH_EVERY_MS) await this.repo.touchSession(session.id, now);
    return { ...(await this.meOf(person)), projectId: session.projectId, stakeholderId: session.stakeholderId, sessionId: session.id };
  }

  async logout(sessionId: string): Promise<void> {
    await this.repo.endSession(sessionId);
  }

  private assertNotLocked(person: PortalPerson | null, now: Date): void {
    if (person?.lockedUntil && person.lockedUntil > now) throw new HttpException('Sign-in is locked for a while after wrong attempts', HttpStatus.TOO_MANY_REQUESTS);
  }

  /** The stakeholder of the link's project with this e-mail, only when the link is live and the person has access with a password. */
  private async signableOf(token: string, email: string, now: Date): Promise<PortalPerson | null> {
    const link = await this.repo.linkOfToken(sha256(token));
    if (!isLive(link, now)) return null;
    const person = await this.repo.personByEmail(link.projectId, email);
    return person && person.access === 'on' && person.passwordHash ? person : null;
  }

  /** The session of the cookie when it is for this live link and has not ended by its own time or by idleness; otherwise a 401 (an ended one is removed). */
  private async liveSession(token: string, secret: string | undefined, now: Date): Promise<PortalSessionView> {
    const link = await this.repo.linkOfToken(sha256(token));
    if (!secret || !isLive(link, now)) throw new UnauthorizedException();
    const session = await this.repo.session(sha256(secret));
    if (!session || session.projectId !== link.projectId) throw new UnauthorizedException();
    if (session.expiresAt <= now || now.getTime() - session.lastSeenAt.getTime() > IDLE_MS) {
      await this.repo.endSession(session.id);
      throw new UnauthorizedException();
    }
    return session;
  }

  private async open(person: PortalPerson, from: { ip: string | null; userAgent: string | null }, now: Date): Promise<{ secret: string; maxAgeMs: number; me: PortalMeDto }> {
    const secret = randomBytes(32).toString('base64url');
    await this.repo.createSession({ id: sha256(secret), projectId: person.projectId, stakeholderId: person.stakeholderId, expiresAt: new Date(now.getTime() + LIFE_MS), ip: from.ip, userAgent: from.userAgent?.slice(0, 300) ?? null });
    await this.log.record({ projectId: person.projectId, actorUserId: null, action: PROJECT_LOG.ownerLogin, params: { name: person.name } });
    return { secret, maxAgeMs: LIFE_MS, me: await this.meOf(person) };
  }

  private async fail(person: PortalPerson | null, now: Date): Promise<never> {
    const lock = person ? await this.repo.registerFailure(person.stakeholderId, MAX_WRONG, new Date(now.getTime() + LOCK_MS), now) : null;
    if (lock && lock > now) throw new HttpException('Sign-in is locked for a while after wrong attempts', HttpStatus.TOO_MANY_REQUESTS);
    throw new UnauthorizedException();
  }

  private async meOf(person: PortalPerson): Promise<PortalMeDto> {
    const project = await this.projects.find(person.projectId);
    const client = project?.clientId ? await this.clients.contactOf(project.clientId) : null;
    return { person: { name: person.name, email: person.email }, project: { name: project?.name ?? '', client: client?.name ?? null }, preview: false };
  }
}
