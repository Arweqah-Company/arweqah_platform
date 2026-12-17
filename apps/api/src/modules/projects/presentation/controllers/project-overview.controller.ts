import { Body, Controller, Get, HttpCode, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { OverviewDetailsDto, OverviewSummaryDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectOverviewDetailsService } from '../../application/services/project-overview-details.service';
import { ProjectOverviewService } from '../../application/services/project-overview.service';
import { ProjectAboutBody } from '../dtos/project-overview.dtos';

/** The two tabs of the project overview: the summary cards and the «About the project and its details» cards.
 * security: self-scoped. No platform key: every method of the services starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key, else 403); each card is left out when its own key, or the key of the page it reads, is missing.
 */
@ApiTags('projects')
@Controller('projects/:id/overview')
@HiddenWithPage('projects')
export class ProjectOverviewController {
  constructor(private readonly summary: ProjectOverviewService, private readonly details: ProjectOverviewDetailsService) {}

  @Get('summary')
  read(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<OverviewSummaryDto> {
    return this.summary.summary(id, user.id);
  }

  @Get('details')
  readDetails(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<OverviewDetailsDto> {
    return this.details.details(id, user.id);
  }

  @Put('about')
  @HttpCode(204)
  async saveAbout(@Param() { id }: IdParam, @Body() body: ProjectAboutBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.details.saveAbout(id, body, user.id);
  }
}
