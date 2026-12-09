import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { MoveStageResultDto, ProjectStagesDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectStagesService } from '../../application/services/project-stages.service';
import { ExtraItemBody, ItemParams, SkipItemBody } from '../dtos/project-stages.dtos';

/** The stages of a project and their lists. Every route is decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id/stages')
@HiddenWithPage('projects')
export class ProjectStagesController {
  constructor(private readonly stages: ProjectStagesService) {}

  @Get()
  list(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ProjectStagesDto> {
    return this.stages.stages(id, user.id);
  }

  @Post('move')
  move(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<MoveStageResultDto> {
    return this.stages.move(id, user.id);
  }

  @Put('items/:itemId/tick')
  @HttpCode(204)
  async tick(@Param() { id, itemId }: ItemParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.stages.tick(id, itemId, user.id);
  }

  @Delete('items/:itemId/tick')
  @HttpCode(204)
  async untick(@Param() { id, itemId }: ItemParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.stages.untick(id, itemId, user.id);
  }

  @Put('items/:itemId/skip')
  @HttpCode(204)
  async skip(@Param() { id, itemId }: ItemParams, @Body() body: SkipItemBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.stages.skip(id, itemId, body, user.id);
  }

  @Delete('items/:itemId/skip')
  @HttpCode(204)
  async unskip(@Param() { id, itemId }: ItemParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.stages.unskip(id, itemId, user.id);
  }

  @Post('extras')
  @HttpCode(204)
  async addExtra(@Param() { id }: IdParam, @Body() body: ExtraItemBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.stages.addExtra(id, body, user.id);
  }

  @Put('extras/:itemId')
  @HttpCode(204)
  async editExtra(@Param() { id, itemId }: ItemParams, @Body() body: ExtraItemBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.stages.editExtra(id, itemId, body, user.id);
  }

  @Delete('extras/:itemId')
  @HttpCode(204)
  async removeExtra(@Param() { id, itemId }: ItemParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.stages.removeExtra(id, itemId, user.id);
  }
}
