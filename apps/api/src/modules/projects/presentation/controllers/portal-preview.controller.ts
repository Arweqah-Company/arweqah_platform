import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { PortalFilesDto, PortalMeDto, PortalMessageDto, PortalPaymentsDto, PortalPlanDto, PortalDecisionsDto, PortalRisksDto, PortalTargetsDto, PortalReportsDto, PortalChatsDto, PortalPreviewPersonDto, PortalRequestDto, PortalRequestRowDto, PortalSummaryDto } from '@arweqah-platform/shared';
import type { Response } from 'express';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { FilesService } from '../../../../core/files/application/files.service';
import { sendOpenedFile, sendPreviewStream } from '../../../../core/files/presentation/send-file';
import { PortalPreviewService } from '../../application/services/portal-preview.service';
import { PreviewAsQuery, PreviewEntryParams, PreviewMessageFileParams, PreviewRequestFileParams, PreviewRequestParams } from '../dtos/portal.dtos';

/** What the team sees when it looks at the portal as the owner party: the same data, read-only, behind the team key «preview» of this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds `client_preview`, else 403). Reads only.
 */
@ApiTags('projects')
@Controller('projects/:id/owner-preview')
@HiddenWithPage('projects')
export class PortalPreviewController {
  constructor(
    private readonly preview: PortalPreviewService,
    private readonly files: FilesService,
  ) {}

  @Get('me')
  me(@Param() { id }: IdParam, @Query() { as }: PreviewAsQuery, @CurrentUser() user: SessionUser): Promise<PortalMeDto> {
    return this.preview.me(id, user.id, as);
  }

  @Get('people')
  people(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PortalPreviewPersonDto[]> {
    return this.preview.peopleOf(id, user.id);
  }

  @Get('summary')
  summary(@Param() { id }: IdParam, @Query() { as }: PreviewAsQuery, @CurrentUser() user: SessionUser): Promise<PortalSummaryDto> {
    return this.preview.summary(id, user.id, as);
  }

  @Get('plan')
  plan(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PortalPlanDto> {
    return this.preview.plan(id, user.id);
  }

  @Get('payments')
  payments(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PortalPaymentsDto> {
    return this.preview.payments(id, user.id);
  }

  @Get('risks')
  risks(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PortalRisksDto> {
    return this.preview.risks(id, user.id);
  }

  @Get('decisions')
  decisions(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PortalDecisionsDto> {
    return this.preview.decisions(id, user.id);
  }

  @Get('chats')
  chats(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PortalChatsDto> {
    return this.preview.chats(id, user.id);
  }

  @Get('reports')
  reports(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PortalReportsDto> {
    return this.preview.reports(id, user.id);
  }

  @Get('targets')
  targets(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PortalTargetsDto> {
    return this.preview.targets(id, user.id);
  }

  @Get('files')
  filesList(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PortalFilesDto> {
    return this.preview.files(id, user.id);
  }

  @Get('files/:entryId/content')
  async fileContent(@Param() { id, entryId }: PreviewEntryParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.preview.fileOf(id, entryId, user.id);
    sendOpenedFile(res, file, await this.files.open(file));
  }

  @Get('requests')
  requests(@Param() { id }: IdParam, @Query() { as }: PreviewAsQuery, @CurrentUser() user: SessionUser): Promise<PortalRequestRowDto[]> {
    return this.preview.requestList(id, user.id, as);
  }

  @Get('requests/:requestId')
  request(@Param() { id, requestId }: PreviewRequestParams, @CurrentUser() user: SessionUser): Promise<PortalRequestDto> {
    return this.preview.request(id, requestId, user.id);
  }

  @Get('requests/:requestId/messages')
  requestMessages(@Param() { id, requestId }: PreviewRequestParams, @Query() { as }: PreviewAsQuery, @CurrentUser() user: SessionUser): Promise<PortalMessageDto[]> {
    return this.preview.requestMessages(id, requestId, user.id, as);
  }

  @Get('requests/:requestId/messages/:messageId/files/:entryId/preview')
  async messageFilePreview(@Param() p: PreviewMessageFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.preview.messageFile(p.id, { requestId: p.requestId, messageId: p.messageId, entryId: p.entryId }, user.id);
    sendPreviewStream(res, file, await this.files.preview(file));
  }

  @Get('requests/:requestId/messages/:messageId/files/:entryId/content')
  async messageFileContent(@Param() p: PreviewMessageFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.preview.messageFile(p.id, { requestId: p.requestId, messageId: p.messageId, entryId: p.entryId }, user.id);
    sendOpenedFile(res, file, await this.files.open(file));
  }

  @Get('requests/:requestId/files/:entryId/content')
  async requestFile(@Param() { id, requestId, entryId }: PreviewRequestFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.preview.requestFile(id, { id: requestId, entryId }, user.id);
    sendOpenedFile(res, file, await this.files.open(file));
  }
}
