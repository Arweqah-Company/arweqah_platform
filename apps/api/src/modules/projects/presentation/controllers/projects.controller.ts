import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CorePermission, type ProjectDto, type ProjectOptionsDto } from '@arweqah-platform/shared';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { Access, HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectsService } from '../../application/services/projects.service';
import { ProjectBody, ProjectPeopleQuery, ProjectsQueryDto } from '../dtos/project.dtos';

@ApiTags('projects')
@Controller('projects')
@HiddenWithPage('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  @RequirePermission(CorePermission.ProjectsView)
  list(@Query() query: ProjectsQueryDto, @Access() ctx: AccessContext): Promise<ProjectDto[]> {
    return this.projects.list(query, ctx);
  }

  @Get('options')
  @RequirePermission(CorePermission.ProjectsView)
  options(@Access() ctx: AccessContext): Promise<ProjectOptionsDto> {
    return this.projects.options(ctx);
  }

  @Get('people')
  @RequirePermission(CorePermission.ProjectsView)
  people(@Query() { q, limit }: ProjectPeopleQuery) {
    return this.projects.searchPeople(q, limit);
  }

  @Get(':id')
  @RequirePermission(CorePermission.ProjectsOverviewView)
  details(@Param() { id }: IdParam, @Access() ctx: AccessContext): Promise<ProjectDto> {
    return this.projects.details(id, ctx);
  }

  @Post()
  @RequirePermission(CorePermission.ProjectsCreate)
  create(@Body() body: ProjectBody, @CurrentUser() user: SessionUser): Promise<ProjectDto> {
    return this.projects.create(body, user.id);
  }

  @Put(':id')
  @RequirePermission(CorePermission.ProjectsUpdate)
  update(@Param() { id }: IdParam, @Body() body: ProjectBody, @CurrentUser() user: SessionUser): Promise<ProjectDto> {
    return this.projects.update(id, body, user.id);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(CorePermission.ProjectsDelete)
  async remove(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<void> {
    await this.projects.remove(id, user.id);
  }
}
