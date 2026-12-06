import { Injectable } from '@nestjs/common';
import { projectKeyOf, type ChangeEmailDto, type ChangeEmailPreviewDto, type ChangeEmailRecipientDto, type ChangeRequestDto, type SendChangeEmailInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PdfRenderer } from '../../../../common/application/pdf-renderer';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { FilesService } from '../../../../core/files/application/files.service';
import { MailSender, type MailAttachment } from '../../../../core/notifications/application/notification-channel';
import { ProjectDocumentsService } from '../../../project-documents/application/services/project-documents.service';
import { ClientsService } from '../../../clients/application/services/clients.service';
import { ProjectChangeEmailRepository } from '../../domain/contracts/project-change-email.repository';
import { ProjectChangeRepository } from '../../domain/contracts/project-change.repository';
import { ProjectFileRepository } from '../../domain/contracts/project-file.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectStakeholderRepository } from '../../domain/contracts/project-stakeholder.repository';
import { ProjectChangeEmailNothingToRetryError, ProjectChangeEmailRecipientError, ProjectChangeEmailStateError } from '../../domain/errors/project.errors';
import type { ChangeEmailView } from '../../domain/types/project-change-email.types';
import { CHANGE_EMAIL_DEFAULT, CHANGE_EMAIL_LINK_LINE, CHANGE_EMAIL_VARIABLES } from '../messages/change-email.messages';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { changePdf, changePdfName, changeVariables, fillTemplate } from '../transformers/change-email.transformer';
import { describeChanges } from './project-contract.service';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectOwnerLinkService } from './project-owner-link.service';

const key = (action: string) => projectKeyOf('payments', action);
const KEY = { send: key('chg_email'), log: key('chg_email_log'), amounts: key('view_amounts') };
/** The document type «Change log» of the project files. */
const CHANGE_LOG_DOCUMENT = '0.5';

/** What the service uses besides its own repositories, grouped so the constructor stays short. */
@Injectable()
export class ChangeEmailDeps {
  constructor(
    readonly access: ProjectAccessService,
    readonly log: ProjectActivityService,
    readonly auditor: ProjectAuditService,
    readonly mail: MailSender,
    readonly files: FilesService,
    readonly projectFiles: ProjectFileRepository,
    readonly plan: ProjectPlanRepository,
    readonly people: PeopleLookupService,
    readonly clients: ClientsService,
    readonly stakeholders: ProjectStakeholderRepository,
    readonly documents: ProjectDocumentsService,
    readonly pdf: PdfRenderer,
    readonly link: ProjectOwnerLinkService,
  ) {}
}

interface Opened {
  change: ChangeRequestDto;
  projectName: string;
  clientId: string | null;
  portalUrl: string | null;
}

/** Emailing a change request to the client and its stakeholders, with the request's PDF, and the log of what was sent. Every method starts with `ProjectAccessService.guard`. */
@Injectable()
export class ProjectChangeEmailService {
  constructor(
    private readonly emails: ProjectChangeEmailRepository,
    private readonly changes: ProjectChangeRepository,
    private readonly projects: ProjectRepository,
    private readonly deps: ChangeEmailDeps,
    private readonly tx: TransactionRunner,
  ) {}

  async preview(projectId: string, changeId: string, actorId: string): Promise<ChangeEmailPreviewDto> {
    await this.deps.access.guard(projectId, actorId, KEY.send);
    const opened = await this.open(projectId, changeId, actorId);
    const values = changeVariables(opened.change, opened.projectName, opened.portalUrl);
    const body = opened.portalUrl ? `${CHANGE_EMAIL_DEFAULT.body}${CHANGE_EMAIL_LINK_LINE}` : CHANGE_EMAIL_DEFAULT.body;
    return {
      recipients: await this.recipientsOf(projectId, opened.clientId),
      subject: CHANGE_EMAIL_DEFAULT.subject,
      body,
      renderedSubject: fillTemplate(CHANGE_EMAIL_DEFAULT.subject, values),
      renderedBody: fillTemplate(body, values),
      variables: [...CHANGE_EMAIL_VARIABLES],
      pdfName: changePdfName(opened.change.seq),
    };
  }

  async list(projectId: string, changeId: string, actorId: string): Promise<ChangeEmailDto[]> {
    await this.deps.access.guard(projectId, actorId, KEY.log);
    if (!(await this.changes.find(projectId, changeId))) throw new NotFoundError('ChangeRequest', changeId);
    return this.describe(await this.emails.listOfChange(changeId));
  }

  async send(ref: { projectId: string; changeId: string; actorId: string }, input: SendChangeEmailInput): Promise<ChangeEmailDto> {
    const { projectId, changeId, actorId } = ref;
    await this.deps.access.guard(projectId, actorId, KEY.send);
    const opened = await this.open(projectId, changeId, actorId);
    const allowed = new Set((await this.recipientsOf(projectId, opened.clientId)).map((r) => r.email));
    if (input.to.some((email) => !allowed.has(email))) throw new ProjectChangeEmailRecipientError();
    const to = [...new Set(input.to)];
    const values = changeVariables(opened.change, opened.projectName, opened.portalUrl);
    const pdf = input.attachPdf ? await this.deps.pdf.render(changePdf(opened.change, opened.projectName)) : null;
    const subject = fillTemplate(input.subject, values);
    const body = fillTemplate(input.body, values);
    const outcome = await this.deliver(to, { subject, text: body, attachments: pdf ? [pdfAttachment(opened.change.seq, pdf)] : [] });
    const id = await this.record({ ref, opened, subject, body, to, attachPdf: input.attachPdf, outcome, pdf });
    return (await this.describe([(await this.emails.find(changeId, id)) as ChangeEmailView]))[0] as ChangeEmailDto;
  }

  /** Sends again to the addresses that failed; the others are not written to twice. */
  async retry(ref: { projectId: string; changeId: string; emailId: string; actorId: string }): Promise<ChangeEmailDto> {
    const { projectId, changeId, emailId, actorId } = ref;
    await this.deps.access.guard(projectId, actorId, KEY.send);
    const opened = await this.open(projectId, changeId, actorId);
    const sent = await this.emails.find(changeId, emailId);
    if (!sent) throw new NotFoundError('ChangeEmail', emailId);
    if (sent.failed.length === 0) throw new ProjectChangeEmailNothingToRetryError();
    const pdf = sent.attachPdf ? await this.deps.pdf.render(changePdf(opened.change, opened.projectName)) : null;
    const outcome = await this.deliver(sent.failed, { subject: sent.subject, text: sent.body, attachments: pdf ? [pdfAttachment(opened.change.seq, pdf)] : [] });
    await this.emails.settle(emailId, { failed: outcome.failed, status: outcome.failed.length === 0 ? 'sent' : 'failed', error: outcome.error });
    this.deps.auditor.emit(actorId, PROJECT_AUDIT.changeEmailed, projectId, { changeId, retry: true, failed: outcome.failed.length });
    return (await this.describe([(await this.emails.find(changeId, emailId)) as ChangeEmailView]))[0] as ChangeEmailDto;
  }

  /** One mail per address, so one bad address does not stop the others. */
  private async deliver(to: string[], mail: { subject: string; text: string; attachments: MailAttachment[] }): Promise<{ failed: string[]; error: string | null }> {
    const failed: string[] = [];
    let error: string | null = null;
    for (const address of to) {
      try {
        await this.deps.mail.send({ ...mail, to: address, purpose: 'change_request' });
      } catch (cause) {
        failed.push(address);
        error ??= `${address}: ${(cause as { details?: { cause?: string } }).details?.cause ?? (cause as Error).message}`;
      }
    }
    return { failed, error };
  }

  private async record(job: { ref: { projectId: string; changeId: string; actorId: string }; opened: Opened; subject: string; body: string; to: string[]; attachPdf: boolean; outcome: { failed: string[]; error: string | null }; pdf: Buffer | null }): Promise<string> {
    const { ref, opened, outcome, pdf } = job;
    const id = await this.tx.run(async (tx) => {
      const made = await this.emails.insert({ changeId: ref.changeId, to: job.to, failed: outcome.failed, subject: job.subject, body: job.body, attachPdf: job.attachPdf, status: outcome.failed.length === 0 ? 'sent' : 'failed', error: outcome.error, sentBy: ref.actorId }, tx);
      await this.deps.log.record({ projectId: ref.projectId, actorUserId: ref.actorId, action: outcome.failed.length === 0 ? PROJECT_LOG.changeEmailed : PROJECT_LOG.changeEmailFailed, params: { title: opened.change.title, count: String(job.to.length) } }, tx);
      return made;
    });
    this.deps.auditor.emit(ref.actorId, PROJECT_AUDIT.changeEmailed, ref.projectId, { changeId: ref.changeId, recipients: job.to.length, failed: outcome.failed.length });
    if (pdf) await this.keepCopy({ projectId: ref.projectId, actorId: ref.actorId, seq: opened.change.seq, pdf });
    return id;
  }

  /** The PDF that was sent is kept under «Change log» in the project's files. */
  private async keepCopy(copy: { projectId: string; actorId: string; seq: number; pdf: Buffer }): Promise<void> {
    if (!(await this.deps.documents.list()).some((d) => d.code === CHANGE_LOG_DOCUMENT)) return;
    const name = changePdfName(copy.seq);
    const stored = await this.deps.files.upload(copy.actorId, { buffer: copy.pdf, originalName: name, size: copy.pdf.length });
    await this.tx.run((tx) => this.deps.projectFiles.insert(copy.projectId, { docCode: CHANGE_LOG_DOCUMENT, kind: 'file', fileId: stored.id, url: null, name, addedBy: copy.actorId }, tx));
  }

  private async open(projectId: string, changeId: string, actorId: string): Promise<Opened> {
    const [change, project] = await Promise.all([this.changes.find(projectId, changeId), this.projects.find(projectId)]);
    if (!change || !project) throw new NotFoundError('ChangeRequest', changeId);
    if (change.status === 'draft') throw new ProjectChangeEmailStateError();
    const amounts = (await this.deps.access.of(actorId, projectId)).keys.includes(KEY.amounts);
    const [described] = await describeChanges({ plan: this.deps.plan, people: this.deps.people }, projectId, [change], amounts);
    return { change: described as ChangeRequestDto, projectName: project.name, clientId: project.clientId, portalUrl: await this.deps.link.activeUrl(projectId) };
  }

  /** The client's address and the stakeholders' addresses of the project. */
  private async recipientsOf(projectId: string, clientId: string | null): Promise<ChangeEmailRecipientDto[]> {
    const client = clientId ? await this.deps.clients.contactOf(clientId) : null;
    const stakeholders = await this.deps.stakeholders.list(projectId, {});
    return [...(client?.email ? [{ email: client.email, name: client.name, source: 'client' as const }] : []), ...stakeholders.map((s) => ({ email: s.email, name: s.name, source: 'stakeholder' as const }))].filter((r, i, all) => all.findIndex((o) => o.email === r.email) === i);
  }

  private async describe(rows: ChangeEmailView[]): Promise<ChangeEmailDto[]> {
    const who = await this.deps.people.describe(rows.flatMap((r) => (r.sentBy ? [r.sentBy] : [])));
    return rows.map((r) => {
      const person = r.sentBy ? who.get(r.sentBy) : undefined;
      return { id: r.id, changeId: r.changeId, to: r.to, subject: r.subject, attachPdf: r.attachPdf, status: r.status, error: r.error, sentBy: r.sentBy && person ? { userId: r.sentBy, nameAr: person.nameAr, nameEn: person.nameEn } : null, sentAt: r.sentAt.toISOString() };
    });
  }
}

const pdfAttachment = (seq: number, content: Buffer): MailAttachment => ({ filename: changePdfName(seq), content, contentType: 'application/pdf' });
