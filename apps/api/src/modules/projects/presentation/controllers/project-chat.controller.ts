import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { ChatPersonDto, ChatThreadDto, ChatThreadsDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { FilesService } from '../../../../core/files/application/files.service';
import { sendOpenedFile, sendPreviewStream } from '../../../../core/files/presentation/send-file';
import { ProjectChatService } from '../../application/services/project-chat.service';
import { ChatEditBody, ChatFileParams, ChatMessageBody, ChatMessageParams, ChatParams, ChatPeopleQuery, ChatShareBody } from '../dtos/project-chat.dtos';

/** The conversations tab of a project: decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role holds the `projects.chat.*` key of the action, else 403); an item of the records tab the caller may not read is a 404.
 */
@ApiTags('projects')
@Controller('projects/:id/chat')
@HiddenWithPage('projects')
export class ProjectChatController {
  constructor(private readonly chat: ProjectChatService, private readonly files: FilesService) {}

  @Get('threads')
  threads(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ChatThreadsDto> {
    return this.chat.threads(id, user.id);
  }

  @Get('people')
  people(@Param() { id }: IdParam, @Query() { search }: ChatPeopleQuery, @CurrentUser() user: SessionUser): Promise<ChatPersonDto[]> {
    return this.chat.peopleOf(id, search ?? '', user.id);
  }

  @Post('read-all')
  @HttpCode(204)
  async readAll(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<void> {
    await this.chat.readAll(id, user.id);
  }

  @Get(':ref')
  thread(@Param() { id, ref }: ChatParams, @CurrentUser() user: SessionUser): Promise<ChatThreadDto> {
    return this.chat.thread(id, ref, user.id);
  }

  @Post(':ref/read')
  @HttpCode(204)
  async read(@Param() { id, ref }: ChatParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.chat.read(id, ref, user.id);
  }

  @Post(':ref/messages')
  async send(@Param() { id, ref }: ChatParams, @Body() body: ChatMessageBody, @CurrentUser() user: SessionUser): Promise<{ id: string }> {
    return { id: await this.chat.send(id, ref, body, user.id) };
  }

  @Put(':ref/messages/:messageId')
  @HttpCode(204)
  async edit(@Param() { id, ref, messageId }: ChatMessageParams, @Body() body: ChatEditBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.chat.edit({ projectId: id, ref, messageId }, body.body, user.id);
  }

  @Delete(':ref/messages/:messageId')
  @HttpCode(204)
  async remove(@Param() { id, ref, messageId }: ChatMessageParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.chat.remove({ projectId: id, ref, messageId }, user.id);
  }

  @Put(':ref/messages/:messageId/share')
  @HttpCode(204)
  async share(@Param() { id, ref, messageId }: ChatMessageParams, @Body() body: ChatShareBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.chat.share({ projectId: id, ref, messageId }, body.shared, user.id);
  }

  @Get(':ref/messages/:messageId/files/:entryId/preview')
  async preview(@Param() p: ChatFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.chat.fileOf({ projectId: p.id, ref: p.ref, messageId: p.messageId }, p.entryId, user.id);
    sendPreviewStream(res, file, await this.files.preview(file));
  }

  @Get(':ref/messages/:messageId/files/:entryId/content')
  async content(@Param() p: ChatFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.chat.fileOf({ projectId: p.id, ref: p.ref, messageId: p.messageId }, p.entryId, user.id);
    sendOpenedFile(res, file, await this.files.open(file));
  }
}
