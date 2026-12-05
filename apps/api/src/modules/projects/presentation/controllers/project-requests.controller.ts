import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { ProjectRequestDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { FilesService } from '../../../../core/files/application/files.service';
import { sendOpenedFile, sendPreviewStream } from '../../../../core/files/presentation/send-file';
import { ProjectRequestsService } from '../../application/services/project-requests.service';
import { AssignBody, AttachBody, CancelBody, ChangeDueBody, CreateRequestBody, RequestFileParams, RequestParams, RespondBody, ShareBody, UpdateRequestBody } from '../dtos/project-requests.dtos';

/** The requests tab of a project: decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key, else 403); a request from the owner party is a 404 for a role without `view_from_owner`.
 */
@ApiTags('projects')
@Controller('projects/:id/requests')
@HiddenWithPage('projects')
export class ProjectRequestsController {
  constructor(private readonly requests: ProjectRequestsService, private readonly files: FilesService) {}

  @Get()
  list(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ProjectRequestDto[]> {
    return this.requests.list(id, user.id);
  }

  @Post()
  async create(@Param() { id }: IdParam, @Body() body: CreateRequestBody, @CurrentUser() user: SessionUser): Promise<{ id: string }> {
    return { id: await this.requests.create(id, body, user.id) };
  }

  @Put(':requestId')
  @HttpCode(204)
  async update(@Param() { id, requestId }: RequestParams, @Body() body: UpdateRequestBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.requests.update(id, requestId, body, user.id);
  }

  @Post(':requestId/advance')
  @HttpCode(204)
  async advance(@Param() { id, requestId }: RequestParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.requests.advance(id, requestId, user.id);
  }

  @Post(':requestId/respond')
  @HttpCode(204)
  async respond(@Param() { id, requestId }: RequestParams, @Body() body: RespondBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.requests.respond(id, requestId, body, user.id);
  }

  @Put(':requestId/due')
  @HttpCode(204)
  async due(@Param() { id, requestId }: RequestParams, @Body() body: ChangeDueBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.requests.changeDue(id, requestId, body, user.id);
  }

  @Post(':requestId/cancel')
  @HttpCode(204)
  async cancel(@Param() { id, requestId }: RequestParams, @Body() body: CancelBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.requests.cancel(id, requestId, body.reason, user.id);
  }

  @Put(':requestId/share')
  @HttpCode(204)
  async share(@Param() { id, requestId }: RequestParams, @Body() body: ShareBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.requests.share(id, requestId, body.shared, user.id);
  }

  @Put(':requestId/assignee')
  @HttpCode(204)
  async assign(@Param() { id, requestId }: RequestParams, @Body() body: AssignBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.requests.assign(id, requestId, body.assigneeUserId, user.id);
  }

  @Post(':requestId/files')
  @HttpCode(204)
  async attach(@Param() { id, requestId }: RequestParams, @Body() body: AttachBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.requests.attach(id, requestId, body.fileId, user.id);
  }

  @Delete(':requestId')
  @HttpCode(204)
  async remove(@Param() { id, requestId }: RequestParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.requests.remove(id, requestId, user.id);
  }

  @Get(':requestId/files/:entryId/preview')
  async preview(@Param() { id, requestId, entryId }: RequestFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.requests.fileOf(id, requestId, entryId, user.id);
    sendPreviewStream(res, file, await this.files.preview(file));
  }

  @Get(':requestId/files/:entryId/content')
  async content(@Param() { id, requestId, entryId }: RequestFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.requests.fileOf(id, requestId, entryId, user.id);
    sendOpenedFile(res, file, await this.files.open(file));
  }
}
