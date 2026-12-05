import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { PlanDraftDto, PlanDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectPlanService } from '../../application/services/project-plan.service';
import { ProjectBaselineService } from '../../application/services/project-baseline.service';
import { BaselineActionBody, PlanItemParams, PlanProgressBody, SavePlanBody } from '../dtos/project-plan.dtos';

/**
 * The plan of one project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id/plan')
@HiddenWithPage('projects')
export class ProjectPlanController {
  constructor(private readonly plan: ProjectPlanService, private readonly baseline: ProjectBaselineService) {}

  @Get()
  read(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PlanDto> {
    return this.plan.plan(id, user.id);
  }

  @Put()
  save(@Param() { id }: IdParam, @Body() body: SavePlanBody, @CurrentUser() user: SessionUser): Promise<PlanDto> {
    return this.plan.save(id, body, user.id);
  }

  @Post('baseline')
  @HttpCode(200)
  setBaseline(@Param() { id }: IdParam, @Body() body: BaselineActionBody, @CurrentUser() user: SessionUser): Promise<PlanDto> {
    return this.baseline.apply(id, body, user.id);
  }

  @Get('draft')
  draft(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<PlanDraftDto | null> {
    return this.plan.draft(id, user.id);
  }

  @Put('draft')
  saveDraft(@Param() { id }: IdParam, @Body() body: SavePlanBody, @CurrentUser() user: SessionUser): Promise<PlanDraftDto | null> {
    return this.plan.saveDraft(id, body, user.id);
  }

  @Delete('draft')
  @HttpCode(204)
  async deleteDraft(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<void> {
    await this.plan.deleteDraft(id, user.id);
  }

  @Put('items/:itemId/progress')
  progress(@Param() { id, itemId }: PlanItemParams, @Body() body: PlanProgressBody, @CurrentUser() user: SessionUser): Promise<PlanDto> {
    return this.plan.setProgress(id, itemId, body, user.id);
  }
}
