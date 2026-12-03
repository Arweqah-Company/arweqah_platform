import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ProjectAccessDto, ProjectActivityDto, ProjectTeamDto } from '@arweqah-platform/shared';
import { projectKeyOf } from '@arweqah-platform/shared';
import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectAccessService } from '../../application/services/project-access.service';
import { ProjectActivityService } from '../../application/services/project-activity.service';
import { ProjectTeamService } from '../../application/services/project-team.service';
import { AddMemberBody, EditMemberBody } from '../dtos/project-team.dtos';

class MemberParams extends createZodDto(z.object({ id: z.uuid(), memberId: z.uuid() })) {}

/** Inside a project: the caller's keys, the team (settings) and the project log. Reading and changing are decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id')
@HiddenWithPage('projects')
export class ProjectTeamController {
  constructor(private readonly team: ProjectTeamService, private readonly access: ProjectAccessService, private readonly log: ProjectActivityService) {}

  @Get('access')
  myAccess(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ProjectAccessDto> {
    return this.access.of(user.id, id);
  }

  @Get('members')
  members(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ProjectTeamDto> {
    return this.team.team(id, user.id);
  }

  @Post('members')
  add(@Param() { id }: IdParam, @Body() body: AddMemberBody, @CurrentUser() user: SessionUser): Promise<ProjectTeamDto> {
    return this.team.add(id, body, user.id);
  }

  @Put('members/:memberId')
  edit(@Param() { id, memberId }: MemberParams, @Body() body: EditMemberBody, @CurrentUser() user: SessionUser): Promise<ProjectTeamDto> {
    return this.team.edit(id, memberId, body, user.id);
  }

  @Delete('members/:memberId')
  @HttpCode(204)
  async remove(@Param() { id, memberId }: MemberParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.team.remove(id, memberId, user.id);
  }

  @Get('activity')
  async activity(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ProjectActivityDto[]> {
    await this.access.assertKey(user.id, id, projectKeyOf('psettings', 'tab_log'));
    return this.log.list(id);
  }
}
