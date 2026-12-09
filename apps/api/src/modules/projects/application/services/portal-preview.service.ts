import { Injectable } from '@nestjs/common';
import { projectKeyOf, type PortalFilesDto, type PortalReportsDto, type PortalChatsDto, type PortalMeDto, type PortalMessageDto, type PortalPaymentsDto, type PortalPlanDto, type PortalDecisionsDto, type PortalRisksDto, type PortalTargetsDto, type PortalPreviewPersonDto, type PortalRequestDto, type PortalRequestRowDto, type PortalSummaryDto } from '@arweqah-platform/shared';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { ProjectStakeholderRepository } from '../../domain/contracts/project-stakeholder.repository';
import { PortalMessagesService } from './portal-messages.service';
import { PortalReadService } from './portal-read.service';
import { PortalRequestsReadService } from './portal-requests-read.service';
import { ProjectAccessService } from './project-access.service';

const KEY = projectKeyOf('psettings', 'client_preview');

/** The team looks at the portal as the owner party sees it: the same read services, so the same shared sections and the same fields, behind the team key «preview». Nothing here writes (the screen simulates the actions). */
@Injectable()
export class PortalPreviewService {
  constructor(
    private readonly access: ProjectAccessService,
    private readonly read: PortalReadService,
    private readonly requests: PortalRequestsReadService,
    private readonly messages: PortalMessagesService,
    private readonly people: ProjectStakeholderRepository,
  ) {}

  /** The people of the owner party the team may look as (those who are not deleted). */
  async peopleOf(projectId: string, actorId: string): Promise<PortalPreviewPersonDto[]> {
    await this.access.guard(projectId, actorId, KEY);
    return (await this.people.list(projectId, {})).map((p) => ({ id: p.id, name: p.name }));
  }

  /** The person to look as: one of this project's people, else 404 (never another project's). */
  private async as(projectId: string, id: string | undefined): Promise<{ id: string; name: string; email: string } | null> {
    if (!id) return null;
    const found = await this.people.find(projectId, id);
    if (!found) throw new NotFoundError('ProjectStakeholder', id);
    return { id: found.id, name: found.name, email: found.email };
  }

  async me(projectId: string, actorId: string, as?: string): Promise<PortalMeDto> {
    const { project } = await this.summary(projectId, actorId, as);
    const who = await this.as(projectId, as);
    return { person: { name: who?.name ?? '', email: who?.email ?? '' }, project: { name: project.name, client: project.client }, preview: true };
  }

  async summary(projectId: string, actorId: string, as?: string): Promise<PortalSummaryDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.summary(projectId, await this.rowsViewer(projectId, as));
  }

  /** The viewer whose «new» marks the screen shows: the chosen person (marks are only read, never written, in a preview). */
  private async rowsViewer(projectId: string, as?: string): Promise<string | null> {
    return (await this.as(projectId, as))?.id ?? null;
  }

  async plan(projectId: string, actorId: string): Promise<PortalPlanDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.planOf(projectId);
  }

  async payments(projectId: string, actorId: string): Promise<PortalPaymentsDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.paymentsOf(projectId);
  }

  async risks(projectId: string, actorId: string): Promise<PortalRisksDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.risksOf(projectId);
  }

  async decisions(projectId: string, actorId: string): Promise<PortalDecisionsDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.decisionsOf(projectId);
  }

  async chats(projectId: string, actorId: string): Promise<PortalChatsDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.chatsOf(projectId);
  }

  async reports(projectId: string, actorId: string): Promise<PortalReportsDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.reportsOf(projectId);
  }

  async targets(projectId: string, actorId: string): Promise<PortalTargetsDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.targetsOf(projectId);
  }

  async files(projectId: string, actorId: string): Promise<PortalFilesDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.filesOf(projectId);
  }

  async fileOf(projectId: string, entryId: string, actorId: string): Promise<StoredFile> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.fileOf(projectId, entryId);
  }

  async requestList(projectId: string, actorId: string, as?: string): Promise<PortalRequestRowDto[]> {
    await this.access.guard(projectId, actorId, KEY);
    return this.requests.list(projectId, await this.rowsViewer(projectId, as));
  }

  async request(projectId: string, id: string, actorId: string): Promise<PortalRequestDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.requests.one(projectId, id);
  }

  async requestMessages(projectId: string, id: string, actorId: string, as?: string): Promise<PortalMessageDto[]> {
    await this.access.guard(projectId, actorId, KEY);
    return this.messages.list(projectId, id, await this.rowsViewer(projectId, as));
  }

  async messageFile(projectId: string, ref: { requestId: string; messageId: string; entryId: string }, actorId: string): Promise<StoredFile> {
    await this.access.guard(projectId, actorId, KEY);
    return this.messages.fileOf(projectId, ref.requestId, { messageId: ref.messageId, entryId: ref.entryId });
  }

  async requestFile(projectId: string, ref: { id: string; entryId: string }, actorId: string): Promise<StoredFile> {
    await this.access.guard(projectId, actorId, KEY);
    return this.requests.fileOf(projectId, ref.id, ref.entryId);
  }
}
