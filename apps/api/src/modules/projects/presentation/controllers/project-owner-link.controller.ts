import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { OwnerLinkDto, OwnerSharesDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectOwnerLinkService } from '../../application/services/project-owner-link.service';
import { OwnerLinkSettingsBody, OwnerSharesBody } from '../dtos/project-owner-link.dtos';

/** The owner party's link of a project, its behaviour and the sections shared through it: decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key, else 403). The link is returned only to those who hold the tab key.
 */
@ApiTags('projects')
@Controller('projects/:id/owner-link')
@HiddenWithPage('projects')
export class ProjectOwnerLinkController {
  constructor(private readonly link: ProjectOwnerLinkService) {}

  @Get()
  get(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<OwnerLinkDto> {
    return this.link.get(id, user.id);
  }

  @Post()
  create(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<OwnerLinkDto> {
    return this.link.create(id, user.id);
  }

  @Post('disable')
  @HttpCode(200)
  disable(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<OwnerLinkDto> {
    return this.link.disable(id, user.id);
  }

  @Put('settings')
  settings(@Param() { id }: IdParam, @Body() body: OwnerLinkSettingsBody, @CurrentUser() user: SessionUser): Promise<OwnerLinkDto> {
    return this.link.updateSettings(id, body, user.id);
  }

  @Get('shares')
  shares(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<OwnerSharesDto> {
    return this.link.shares(id, user.id);
  }

  @Put('shares')
  setShares(@Param() { id }: IdParam, @Body() body: OwnerSharesBody, @CurrentUser() user: SessionUser): Promise<OwnerSharesDto> {
    return this.link.setShares(id, body, user.id);
  }
}
