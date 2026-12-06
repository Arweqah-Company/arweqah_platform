import { Injectable } from '@nestjs/common';
import { projectKeyOf, type PortalFilesDto, type PortalMeDto, type PortalMessageDto, type PortalPaymentsDto, type PortalPlanDto, type PortalRequestDto, type PortalRequestRowDto, type PortalSummaryDto } from '@arweqah-platform/shared';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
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
  ) {}

  async me(projectId: string, actorId: string): Promise<PortalMeDto> {
    const { project } = await this.summary(projectId, actorId);
    return { person: { name: '', email: '' }, project: { name: project.name, client: project.client }, preview: true };
  }

  async summary(projectId: string, actorId: string): Promise<PortalSummaryDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.summary(projectId);
  }

  async plan(projectId: string, actorId: string): Promise<PortalPlanDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.planOf(projectId);
  }

  async payments(projectId: string, actorId: string): Promise<PortalPaymentsDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.paymentsOf(projectId);
  }

  async files(projectId: string, actorId: string): Promise<PortalFilesDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.filesOf(projectId);
  }

  async fileOf(projectId: string, entryId: string, actorId: string): Promise<StoredFile> {
    await this.access.guard(projectId, actorId, KEY);
    return this.read.fileOf(projectId, entryId);
  }

  async requestList(projectId: string, actorId: string): Promise<PortalRequestRowDto[]> {
    await this.access.guard(projectId, actorId, KEY);
    return this.requests.list(projectId);
  }

  async request(projectId: string, id: string, actorId: string): Promise<PortalRequestDto> {
    await this.access.guard(projectId, actorId, KEY);
    return this.requests.one(projectId, id);
  }

  async requestMessages(projectId: string, id: string, actorId: string): Promise<PortalMessageDto[]> {
    await this.access.guard(projectId, actorId, KEY);
    return this.messages.list(projectId, id, null);
  }

  async requestFile(projectId: string, ref: { id: string; entryId: string }, actorId: string): Promise<StoredFile> {
    await this.access.guard(projectId, actorId, KEY);
    return this.requests.fileOf(projectId, ref.id, ref.entryId);
  }
}
