import { Injectable } from '@nestjs/common';
import { OWNER_INVITATION_PASSWORD_VARIABLE, OWNER_INVITATION_VARIABLES, projectKeyOf, type OwnerInvitationDto, type OwnerInvitationPreviewDto, type SendOwnerInvitationInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { MailSender } from '../../../../core/notifications/application/notification-channel';
import { ProjectOwnerInvitationRepository } from '../../domain/contracts/project-owner-invitation.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectStakeholderRepository } from '../../domain/contracts/project-stakeholder.repository';
import { OwnerInvitationPasswordMissingError, OwnerInvitationRecipientError, OwnerLinkStateError } from '../../domain/errors/project.errors';
import type { InvitationRecipientView, OwnerInvitationView } from '../../domain/types/project-owner-link.types';
import { OWNER_INVITATION_DEFAULT, OWNER_INVITATION_PASSWORD_MESSAGE } from '../messages/owner-invitation.messages';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { fillTemplate } from '../transformers/change-email.transformer';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectOwnerLinkService } from './project-owner-link.service';
import { ProjectStakeholdersService } from './project-stakeholders.service';

const KEY = projectKeyOf('psettings', 'client_email');
const SAMPLE_PASSWORD = '••••••••••••';

/** The invitation e-mail to the owner party: who it goes to, the message with its variables, a new password for each recipient (in the same message or in a separate one), and the log of what was sent. Every method starts with `ProjectAccessService.guard`. */
@Injectable()
export class ProjectOwnerInvitationService {
  constructor(
    private readonly invitations: ProjectOwnerInvitationRepository,
    private readonly stakeholders: ProjectStakeholderRepository,
    private readonly stakeholderService: ProjectStakeholdersService,
    private readonly link: ProjectOwnerLinkService,
    private readonly projects: ProjectRepository,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly mail: MailSender,
    private readonly log: ProjectActivityService,
    private readonly auditor: ProjectAuditService,
    private readonly tx: TransactionRunner,
  ) {}

  async preview(projectId: string, actorId: string): Promise<OwnerInvitationPreviewDto> {
    await this.access.guard(projectId, actorId, KEY);
    const { name } = await this.activeLink(projectId);
    const recipients = (await this.stakeholders.list(projectId, {})).map((s) => ({ id: s.id, name: s.name, email: s.email, hasAccess: s.access === 'on' }));
    const sample = { '{{الاسم}}': recipients[0]?.name ?? '—', '{{اسم_المشروع}}': name, '{{الرابط}}': 'https://…/portal/…', '{{البريد}}': recipients[0]?.email ?? '—', [OWNER_INVITATION_PASSWORD_VARIABLE]: SAMPLE_PASSWORD };
    return { recipients, subject: OWNER_INVITATION_DEFAULT.subject, body: OWNER_INVITATION_DEFAULT.body, variables: [...OWNER_INVITATION_VARIABLES], renderedSubject: fillTemplate(OWNER_INVITATION_DEFAULT.subject, sample), renderedBody: fillTemplate(OWNER_INVITATION_DEFAULT.body, sample) };
  }

  async list(projectId: string, actorId: string): Promise<OwnerInvitationDto[]> {
    await this.access.guard(projectId, actorId, KEY);
    const rows = await this.invitations.list(projectId);
    const names = await this.people.describe(rows.flatMap((r) => (r.sentBy ? [r.sentBy] : [])));
    return rows.map((r) => describe(r, names.get(r.sentBy)));
  }

  /** Sends one message (and, when asked, a second one with the password) to each person chosen; each gets a new password at that moment. A message that does not hold the password variable must go with a separate password message. */
  async send(projectId: string, input: SendOwnerInvitationInput, actorId: string): Promise<OwnerInvitationDto> {
    await this.access.guard(projectId, actorId, KEY);
    const { url, name } = await this.activeLink(projectId);
    if (!input.separatePassword && !input.body.includes(OWNER_INVITATION_PASSWORD_VARIABLE)) throw new OwnerInvitationPasswordMissingError();
    const chosen = new Set(input.to);
    const known = (await this.stakeholders.list(projectId, {})).filter((s) => chosen.has(s.id));
    if (known.length !== chosen.size) throw new OwnerInvitationRecipientError();
    const recipients: InvitationRecipientView[] = [];
    for (const s of known) recipients.push(await this.inviteOne({ projectId, actorId, stakeholderId: s.id }, { url, project: name, input }));
    return this.record(projectId, input, recipients, actorId);
  }

  private async inviteOne(who: { projectId: string; actorId: string; stakeholderId: string }, ctx: { url: string; project: string; input: SendOwnerInvitationInput }): Promise<InvitationRecipientView> {
    const person = await this.stakeholderService.issuePassword(who.projectId, who.stakeholderId, who.actorId);
    const values = { '{{الاسم}}': person.name, '{{اسم_المشروع}}': ctx.project, '{{الرابط}}': ctx.url, '{{البريد}}': person.email, [OWNER_INVITATION_PASSWORD_VARIABLE]: ctx.input.separatePassword ? '(في رسالة منفصلة)' : person.password };
    const passwordValues = { ...values, [OWNER_INVITATION_PASSWORD_VARIABLE]: person.password };
    const sent = await this.deliver(person.email, { subject: fillTemplate(ctx.input.subject, values), text: fillTemplate(ctx.input.body, values) })
      && (!ctx.input.separatePassword || (await this.deliver(person.email, { subject: fillTemplate(OWNER_INVITATION_PASSWORD_MESSAGE.subject, passwordValues), text: fillTemplate(OWNER_INVITATION_PASSWORD_MESSAGE.body, passwordValues) })));
    return { stakeholderId: who.stakeholderId, name: person.name, email: person.email, sent };
  }

  private async deliver(to: string, mail: { subject: string; text: string }): Promise<boolean> {
    try {
      await this.mail.send({ ...mail, to, purpose: 'owner_invitation' });
      return true;
    } catch {
      return false;
    }
  }

  private async record(projectId: string, input: SendOwnerInvitationInput, recipients: InvitationRecipientView[], actorId: string): Promise<OwnerInvitationDto> {
    const ok = recipients.filter((r) => r.sent).length;
    const status = ok === recipients.length ? 'sent' : ok === 0 ? 'failed' : 'partial';
    const id = await this.tx.run(async (tx) => {
      const made = await this.invitations.add({ projectId, subject: input.subject, body: input.body, separatePassword: input.separatePassword, recipients, status, sentBy: actorId }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.ownerInvited, params: { count: String(recipients.length) } }, tx);
      return made;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.ownerInvited, projectId, { count: recipients.length, failed: recipients.length - ok, separatePassword: input.separatePassword });
    const saved = (await this.invitations.list(projectId)).find((r) => r.id === id);
    if (!saved) throw new NotFoundError('OwnerInvitation', id);
    return describe(saved, (await this.people.describe([actorId])).get(actorId));
  }

  private async activeLink(projectId: string): Promise<{ url: string; name: string }> {
    const link = await this.link.activeUrl(projectId);
    if (!link) throw new OwnerLinkStateError('There is no active link to invite people to');
    const project = await this.projects.find(projectId);
    return { url: link, name: project?.name ?? '' };
  }
}

function describe(r: OwnerInvitationView, by: { nameAr: string; nameEn: string } | undefined): OwnerInvitationDto {
  return { id: r.id, subject: r.subject, body: r.body, separatePassword: r.separatePassword, status: r.status, recipients: r.recipients.map((p) => ({ name: p.name, email: p.email, sent: p.sent })), sentByNameAr: by?.nameAr ?? null, sentByNameEn: by?.nameEn ?? null, sentAt: r.createdAt.toISOString() };
}
