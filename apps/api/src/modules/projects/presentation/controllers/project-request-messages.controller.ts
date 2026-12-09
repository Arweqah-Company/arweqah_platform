import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { ProjectRequestMessageDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { FilesService } from '../../../../core/files/application/files.service';
import { sendOpenedFile, sendPreviewStream } from '../../../../core/files/presentation/send-file';
import { ProjectRequestMessagesService } from '../../application/services/project-request-messages.service';
import { CreateMessageBody, LikeMessageBody, MessageFileParams, MessageParams, MessagesParams, UpdateMessageBody } from '../dtos/project-request-messages.dtos';

/** The conversation inside a request (team side), decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service opens the request through `ProjectRequestsService.open` (the project exists, else 404; the team role holds `projects.requests.view`, else 403; a request the caller may not see is a 404) and then checks its own `projects.chat.*` key.
 */
@ApiTags('projects')
@Controller('projects/:id/requests/:requestId/messages')
@HiddenWithPage('projects')
export class ProjectRequestMessagesController {
  constructor(private readonly messages: ProjectRequestMessagesService, private readonly files: FilesService) {}

  @Get()
  list(@Param() { id, requestId }: MessagesParams, @CurrentUser() user: SessionUser): Promise<ProjectRequestMessageDto[]> {
    return this.messages.list(id, requestId, user.id);
  }

  @Post()
  async create(@Param() { id, requestId }: MessagesParams, @Body() body: CreateMessageBody, @CurrentUser() user: SessionUser): Promise<{ id: string }> {
    return { id: await this.messages.create(id, requestId, body, user.id) };
  }

  @Put(':messageId')
  @HttpCode(204)
  async edit(@Param() { id, requestId, messageId }: MessageParams, @Body() body: UpdateMessageBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.messages.edit({ projectId: id, requestId, messageId }, body.body, user.id);
  }

  @Delete(':messageId')
  @HttpCode(204)
  async remove(@Param() { id, requestId, messageId }: MessageParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.messages.remove({ projectId: id, requestId, messageId }, user.id);
  }

  @Put(':messageId/like')
  @HttpCode(204)
  async like(@Param() { id, requestId, messageId }: MessageParams, @Body() body: LikeMessageBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.messages.like({ projectId: id, requestId, messageId }, body.liked, user.id);
  }

  @Get(':messageId/files/:entryId/preview')
  async preview(@Param() p: MessageFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.messages.fileOf(p.id, p.requestId, { messageId: p.messageId, entryId: p.entryId }, user.id);
    sendPreviewStream(res, file, await this.files.preview(file));
  }

  @Get(':messageId/files/:entryId/content')
  async content(@Param() p: MessageFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.messages.fileOf(p.id, p.requestId, { messageId: p.messageId, entryId: p.entryId }, user.id);
    sendOpenedFile(res, file, await this.files.open(file));
  }
}
