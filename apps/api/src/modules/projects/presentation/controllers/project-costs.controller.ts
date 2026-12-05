import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { CostLevelRowDto, CostMonthRowDto, ProjectCostsDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectCostsService } from '../../application/services/project-costs.service';
import { AddBudgetLinesBody, BudgetLineParams, CostStatsQuery, UpdateBudgetLineBody } from '../dtos/project-costs.dtos';

/** The costs tab of a project: decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key of the action, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id/costs')
@HiddenWithPage('projects')
export class ProjectCostsController {
  constructor(private readonly costs: ProjectCostsService) {}

  @Get()
  get(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ProjectCostsDto> {
    return this.costs.get(id, user.id);
  }

  @Get('stats')
  stats(@Param() { id }: IdParam, @Query() { level }: CostStatsQuery, @CurrentUser() user: SessionUser): Promise<CostLevelRowDto[]> {
    return this.costs.stats(id, level, user.id);
  }

  @Get('months')
  months(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<CostMonthRowDto[]> {
    return this.costs.months(id, user.id);
  }

  @Post('lines')
  async add(@Param() { id }: IdParam, @Body() body: AddBudgetLinesBody, @CurrentUser() user: SessionUser): Promise<{ ids: string[] }> {
    return { ids: await this.costs.add(id, body, user.id) };
  }

  @Put('lines/:lineId')
  @HttpCode(204)
  async update(@Param() { id, lineId }: BudgetLineParams, @Body() body: UpdateBudgetLineBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.costs.update(id, lineId, body, user.id);
  }

  @Delete('lines/:lineId')
  @HttpCode(204)
  async remove(@Param() { id, lineId }: BudgetLineParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.costs.remove(id, lineId, user.id);
  }
}
