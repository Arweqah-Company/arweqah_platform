import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { StakeholderDto, StakeholderPasswordDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectStakeholdersService } from '../../application/services/project-stakeholders.service';
import { StakeholderBody, StakeholderParams, StakeholdersQueryDto } from '../dtos/project-stakeholders.dtos';

/** The stakeholders of a project: decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id/stakeholders')
@HiddenWithPage('projects')
export class ProjectStakeholdersController {
  constructor(private readonly stakeholders: ProjectStakeholdersService) {}

  @Get()
  list(@Param() { id }: IdParam, @Query() query: StakeholdersQueryDto, @CurrentUser() user: SessionUser): Promise<StakeholderDto[]> {
    return this.stakeholders.list(id, query, user.id);
  }

  @Post()
  create(@Param() { id }: IdParam, @Body() body: StakeholderBody, @CurrentUser() user: SessionUser): Promise<StakeholderDto> {
    return this.stakeholders.create(id, body, user.id);
  }

  @Put(':stakeholderId')
  update(@Param() { id, stakeholderId }: StakeholderParams, @Body() body: StakeholderBody, @CurrentUser() user: SessionUser): Promise<StakeholderDto> {
    return this.stakeholders.update(id, stakeholderId, body, user.id);
  }

  @Delete(':stakeholderId')
  @HttpCode(204)
  async remove(@Param() { id, stakeholderId }: StakeholderParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.stakeholders.remove(id, stakeholderId, user.id);
  }

  @Post(':stakeholderId/access')
  grant(@Param() { id, stakeholderId }: StakeholderParams, @CurrentUser() user: SessionUser): Promise<StakeholderPasswordDto> {
    return this.stakeholders.grant(id, stakeholderId, user.id);
  }

  @Post(':stakeholderId/password')
  regenerate(@Param() { id, stakeholderId }: StakeholderParams, @CurrentUser() user: SessionUser): Promise<StakeholderPasswordDto> {
    return this.stakeholders.regenerate(id, stakeholderId, user.id);
  }

  @Post(':stakeholderId/unlock')
  @HttpCode(200)
  unlock(@Param() { id, stakeholderId }: StakeholderParams, @CurrentUser() user: SessionUser): Promise<StakeholderDto> {
    return this.stakeholders.unlock(id, stakeholderId, user.id);
  }

  @Delete(':stakeholderId/access')
  revoke(@Param() { id, stakeholderId }: StakeholderParams, @CurrentUser() user: SessionUser): Promise<StakeholderDto> {
    return this.stakeholders.revoke(id, stakeholderId, user.id);
  }
}
