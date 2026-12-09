import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CorePermission, type ProjectRoleDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectRolesService } from '../../application/services/project-roles.service';
import { ProjectRoleKeysBody, ProjectRoleNameBody } from '../dtos/project-role.dtos';

@ApiTags('project-roles')
@Controller('project-roles')
@HiddenWithPage('project-roles')
export class ProjectRolesController {
  constructor(private readonly roles: ProjectRolesService) {}

  @Get()
  @RequirePermission(CorePermission.ProjectRolesView)
  list(): Promise<ProjectRoleDto[]> {
    return this.roles.list();
  }

  @Post()
  @RequirePermission(CorePermission.ProjectRolesCreate)
  create(@Body() body: ProjectRoleNameBody, @CurrentUser() user: SessionUser): Promise<ProjectRoleDto> {
    return this.roles.create(body.name, user.id);
  }

  @Put(':id')
  @RequirePermission(CorePermission.ProjectRolesRename)
  rename(@Param() { id }: IdParam, @Body() body: ProjectRoleNameBody, @CurrentUser() user: SessionUser): Promise<ProjectRoleDto> {
    return this.roles.rename(id, body.name, user.id);
  }

  @Put(':id/keys')
  @RequirePermission(CorePermission.ProjectRolesSetKeys)
  setKeys(@Param() { id }: IdParam, @Body() body: ProjectRoleKeysBody, @CurrentUser() user: SessionUser): Promise<ProjectRoleDto> {
    return this.roles.setKeys(id, body.keys, user.id);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(CorePermission.ProjectRolesDelete)
  async remove(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<void> {
    await this.roles.remove(id, user.id);
  }
}
