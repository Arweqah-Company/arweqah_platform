import { Injectable, Logger } from '@nestjs/common';
import { projectRequestCode, type OwnerUpdateKind, type OwnerUpdateMessage } from '@arweqah-platform/shared';
import { MailSender } from '../../../../core/notifications/application/notification-channel';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectRequestRepository } from '../../domain/contracts/project-request.repository';
import { ProjectStakeholderRepository } from '../../domain/contracts/project-stakeholder.repository';
import { OWNER_UPDATE_TEXT } from '../messages/owner-update.messages';
import { ProjectOwnerLinkService } from './project-owner-link.service';

/** The e-mail that tells the people of the owner party (those whose access works) that the team did something on a request they can see: what happened and the link to the portal, never the text of a conversation. */
@Injectable()
export class OwnerUpdateMailService {
  private readonly logger = new Logger(OwnerUpdateMailService.name);

  constructor(
    private readonly projects: ProjectRepository,
    private readonly requests: ProjectRequestRepository,
    private readonly stakeholders: ProjectStakeholderRepository,
    private readonly link: ProjectOwnerLinkService,
    private readonly mail: MailSender,
  ) {}

  async send(update: OwnerUpdateMessage): Promise<void> {
    const [project, request, url] = await Promise.all([this.projects.find(update.projectId), this.requests.find(update.projectId, update.requestId), this.link.activeUrl(update.projectId)]);
    if (!project || !request || !request.sharedWithOwner || !url) return;
    const people = (await this.stakeholders.list(update.projectId, { access: 'on' })).filter((p) => p.access === 'on');
    const text = OWNER_UPDATE_TEXT(project.name, `${projectRequestCode(request.seq)} · ${request.title}`, update.kind as OwnerUpdateKind, url);
    for (const person of people) {
      try {
        await this.mail.send({ to: person.email, subject: text.subject, text: text.body, purpose: 'owner_update' });
      } catch (error) {
        this.logger.warn(`Owner update e-mail to ${person.email} failed: ${String(error)}`);
      }
    }
  }
}
