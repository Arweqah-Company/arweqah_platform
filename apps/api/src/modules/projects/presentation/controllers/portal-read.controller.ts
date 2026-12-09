import { Controller, Param, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { PortalFilesDto, PortalMessageDto, PortalPaymentsDto, PortalPlanDto, PortalDecisionsDto, PortalRisksDto, PortalTargetsDto, PortalReportsDto, PortalChatsDto, PortalRequestDto, PortalRequestRowDto, PortalSummaryDto } from '@arweqah-platform/shared';
import type { Response } from 'express';
import { FilesService } from '../../../../core/files/application/files.service';
import { sendOpenedFile, sendPreviewStream } from '../../../../core/files/presentation/send-file';
import { PortalUser, type PortalCaller } from '../../application/policies/portal.guard';
import { PortalReadService } from '../../application/services/portal-read.service';
import { PortalMessagesService } from '../../application/services/portal-messages.service';
import { PortalRequestsReadService } from '../../application/services/portal-requests-read.service';
import { PortalEntryParams, PortalReportFileParams, PortalMessageFileParams, PortalRequestFileParams, PortalRequestParams } from '../dtos/portal.dtos';
import { PortalGet } from './portal-route';

/** What the owner party reads (summary, plan, requests, payments, files): only what the manager shared, each route behind `PortalGuard` through `PortalGet`.
 * security: self-scoped. Every route is `PortalGet` = `@AllowAnonymous()` (the employees' session is not used here) + `PortalGuard` (the owner-party cookie, the live link, the person's access), `no-store` and `noindex`; the project always comes from the session, never from the request.
 */
@ApiTags('portal')
@Controller('portal/:token')
export class PortalReadController {
  constructor(
    private readonly read: PortalReadService,
    private readonly requests: PortalRequestsReadService,
    private readonly messages: PortalMessagesService,
    private readonly files: FilesService,
  ) {}

  @PortalGet('summary')
  summary(@PortalUser() who: PortalCaller): Promise<PortalSummaryDto> {
    return this.read.summary(who.projectId, who.stakeholderId);
  }

  @PortalGet('plan')
  plan(@PortalUser() who: PortalCaller): Promise<PortalPlanDto> {
    return this.read.planOf(who.projectId);
  }

  @PortalGet('payments')
  payments(@PortalUser() who: PortalCaller): Promise<PortalPaymentsDto> {
    return this.read.paymentsOf(who.projectId);
  }

  @PortalGet('risks')
  risks(@PortalUser() who: PortalCaller): Promise<PortalRisksDto> {
    return this.read.risksOf(who.projectId);
  }

  @PortalGet('decisions')
  decisions(@PortalUser() who: PortalCaller): Promise<PortalDecisionsDto> {
    return this.read.decisionsOf(who.projectId);
  }

  @PortalGet('chats')
  chats(@PortalUser() who: PortalCaller): Promise<PortalChatsDto> {
    return this.read.chatsOf(who.projectId, who.stakeholderId);
  }

  @PortalGet('reports')
  reports(@PortalUser() who: PortalCaller): Promise<PortalReportsDto> {
    return this.read.reportsOf(who.projectId);
  }

  @PortalGet('targets')
  targets(@PortalUser() who: PortalCaller): Promise<PortalTargetsDto> {
    return this.read.targetsOf(who.projectId);
  }

  @PortalGet('reports/:rid/files/:fileId/preview')
  async reportFilePreview(@Param() { rid, fileId }: PortalReportFileParams, @PortalUser() who: PortalCaller, @Res() res: Response): Promise<void> {
    const file = await this.read.reportFileOf(who.projectId, rid, fileId);
    sendPreviewStream(res, file, await this.files.preview(file));
  }

  @PortalGet('reports/:rid/files/:fileId/content')
  async reportFile(@Param() { rid, fileId }: PortalReportFileParams, @PortalUser() who: PortalCaller, @Res() res: Response): Promise<void> {
    const file = await this.read.reportFileOf(who.projectId, rid, fileId);
    sendOpenedFile(res, file, await this.files.open(file));
  }

  @PortalGet('files')
  filesList(@PortalUser() who: PortalCaller): Promise<PortalFilesDto> {
    return this.read.filesOf(who.projectId);
  }

  @PortalGet('files/:entryId/content')
  async fileContent(@Param() { entryId }: PortalEntryParams, @PortalUser() who: PortalCaller, @Res() res: Response): Promise<void> {
    const file = await this.read.fileOf(who.projectId, entryId);
    sendOpenedFile(res, file, await this.files.open(file));
  }

  @PortalGet('requests')
  requestsList(@PortalUser() who: PortalCaller): Promise<PortalRequestRowDto[]> {
    return this.requests.list(who.projectId, who.stakeholderId);
  }

  @PortalGet('requests/:id')
  request(@Param() { id }: PortalRequestParams, @PortalUser() who: PortalCaller): Promise<PortalRequestDto> {
    return this.requests.one(who.projectId, id, who.stakeholderId);
  }

  @PortalGet('requests/:id/messages')
  requestMessages(@Param() { id }: PortalRequestParams, @PortalUser() who: PortalCaller): Promise<PortalMessageDto[]> {
    return this.messages.list(who.projectId, id, who.stakeholderId);
  }

  @PortalGet('requests/:id/messages/:messageId/files/:entryId/preview')
  async messageFilePreview(@Param() p: PortalMessageFileParams, @PortalUser() who: PortalCaller, @Res() res: Response): Promise<void> {
    const file = await this.messages.fileOf(who.projectId, p.id, { messageId: p.messageId, entryId: p.entryId });
    sendPreviewStream(res, file, await this.files.preview(file));
  }

  @PortalGet('requests/:id/messages/:messageId/files/:entryId/content')
  async messageFile(@Param() p: PortalMessageFileParams, @PortalUser() who: PortalCaller, @Res() res: Response): Promise<void> {
    const file = await this.messages.fileOf(who.projectId, p.id, { messageId: p.messageId, entryId: p.entryId });
    sendOpenedFile(res, file, await this.files.open(file));
  }

  @PortalGet('requests/:id/files/:entryId/content')
  async requestFile(@Param() { id, entryId }: PortalRequestFileParams, @PortalUser() who: PortalCaller, @Res() res: Response): Promise<void> {
    const file = await this.requests.fileOf(who.projectId, id, entryId);
    sendOpenedFile(res, file, await this.files.open(file));
  }
}
