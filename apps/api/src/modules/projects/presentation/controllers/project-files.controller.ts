import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { ProjectFilesDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { FilesService } from '../../../../core/files/application/files.service';
import { sendOpenedFile, sendPreviewStream } from '../../../../core/files/presentation/send-file';
import { ProjectFilesService } from '../../application/services/project-files.service';
import { AddFileEntryBody, DocumentParams, EntryParams, RequiredBody } from '../dtos/project-files.dtos';

/** The files tab of a project: decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id/files')
@HiddenWithPage('projects')
export class ProjectFilesController {
  constructor(private readonly projectFiles: ProjectFilesService, private readonly files: FilesService) {}

  @Get()
  list(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ProjectFilesDto> {
    return this.projectFiles.list(id, user.id);
  }

  @Post('documents/:code')
  @HttpCode(204)
  async add(@Param() { id, code }: DocumentParams, @Body() body: AddFileEntryBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.projectFiles.add(id, code, body, user.id);
  }

  @Put('documents/:code/required')
  @HttpCode(204)
  async setRequired(@Param() { id, code }: DocumentParams, @Body() body: RequiredBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.projectFiles.setRequired(id, code, body.required, user.id);
  }

  @Delete('entries/:entryId')
  @HttpCode(204)
  async remove(@Param() { id, entryId }: EntryParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.projectFiles.remove(id, entryId, user.id);
  }

  @Get('entries/:entryId/preview')
  async preview(@Param() { id, entryId }: EntryParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.projectFiles.fileOf(id, entryId, user.id, 'preview');
    sendPreviewStream(res, file, await this.files.preview(file));
  }

  @Get('entries/:entryId/content')
  async content(@Param() { id, entryId }: EntryParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.projectFiles.fileOf(id, entryId, user.id, 'download');
    sendOpenedFile(res, file, await this.files.open(file));
  }
}
