import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { LinkedTasksDto, PersonRefDto, ProjectItemOptionDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { Access, HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectTasksService } from '../../application/services/project-tasks.service';
import { ProjectTaskBody, ProjectTaskItemBody, ProjectTaskParams } from '../dtos/project-tasks.dtos';

/** The tasks tab of a project (FR-299): decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key of the action, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id/tasks')
@HiddenWithPage('projects')
export class ProjectTasksController {
  constructor(private readonly tasks: ProjectTasksService) {}

  @Get()
  list(@Access() ctx: AccessContext, @Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<LinkedTasksDto> {
    return this.tasks.list(ctx, id, user.id);
  }

  @Get('assignees')
  assignees(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PersonRefDto[]> {
    return this.tasks.assignees(id, user.id);
  }

  @Get('items')
  items(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ProjectItemOptionDto[]> {
    return this.tasks.itemOptions(id, user.id);
  }

  @Post()
  create(@Access() ctx: AccessContext, @Param() { id }: IdParam, @Body() body: ProjectTaskBody, @CurrentUser() user: SessionUser): Promise<LinkedTasksDto> {
    return this.tasks.create(ctx, id, user.id, body);
  }

  @Put(':taskId/item')
  @HttpCode(204)
  async setItem(@Param() { id, taskId }: ProjectTaskParams, @Body() body: ProjectTaskItemBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.tasks.setItem(id, user.id, taskId, body.item);
  }
}
