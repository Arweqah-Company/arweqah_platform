import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { TargetDetailDto, TargetsDto, TargetWorkUpdateDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectTargetWorksService } from '../../application/services/project-target-works.service';
import { ProjectTargetsService } from '../../application/services/project-targets.service';
import { TargetBody, TargetListQueryDto, TargetMeasurementBody, TargetMeasurementParams, TargetParams, TargetQuantityBody, TargetUpdateBody, TargetWorkBody, TargetWorkParams } from '../dtos/project-targets.dtos';

/** The targets tab of a project: decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the services starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key of the action, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id/targets')
@HiddenWithPage('projects')
export class ProjectTargetsController {
  constructor(private readonly targets: ProjectTargetsService, private readonly works: ProjectTargetWorksService) {}

  @Get()
  list(@Param() { id }: IdParam, @Query() query: TargetListQueryDto, @CurrentUser() user: SessionUser): Promise<TargetsDto> {
    return this.targets.list(id, query, user.id);
  }

  @Post()
  create(@Param() { id }: IdParam, @Body() body: TargetBody, @CurrentUser() user: SessionUser): Promise<TargetDetailDto> {
    return this.targets.create(id, body, user.id);
  }

  @Get(':tid')
  get(@Param() { id, tid }: TargetParams, @CurrentUser() user: SessionUser): Promise<TargetDetailDto> {
    return this.targets.get(id, tid, user.id);
  }

  @Put(':tid')
  update(@Param() { id, tid }: TargetParams, @Body() body: TargetUpdateBody, @CurrentUser() user: SessionUser): Promise<TargetDetailDto> {
    return this.targets.update(id, tid, body, user.id);
  }

  @Delete(':tid')
  @HttpCode(204)
  async remove(@Param() { id, tid }: TargetParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.targets.remove(id, tid, user.id);
  }

  @Post(':tid/works')
  async addWork(@Param() { id, tid }: TargetParams, @Body() body: TargetWorkBody, @CurrentUser() user: SessionUser): Promise<{ id: string }> {
    return { id: await this.works.addWork(id, tid, body, user.id) };
  }

  @Put('works/:wid')
  @HttpCode(204)
  async updateWork(@Param() { id, wid }: TargetWorkParams, @Body() body: TargetWorkBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.works.updateWork(id, wid, body, user.id);
  }

  @Delete('works/:wid')
  @HttpCode(204)
  async removeWork(@Param() { id, wid }: TargetWorkParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.works.removeWork(id, wid, user.id);
  }

  @Post('works/:wid/quantity')
  @HttpCode(204)
  async setQuantity(@Param() { id, wid }: TargetWorkParams, @Body() body: TargetQuantityBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.works.setQuantity(id, wid, body, user.id);
  }

  @Get('works/:wid/updates')
  updates(@Param() { id, wid }: TargetWorkParams, @CurrentUser() user: SessionUser): Promise<TargetWorkUpdateDto[]> {
    return this.works.updatesOf(id, wid, user.id);
  }

  @Post(':tid/measurements')
  async addMeasurement(@Param() { id, tid }: TargetParams, @Body() body: TargetMeasurementBody, @CurrentUser() user: SessionUser): Promise<{ id: string }> {
    return { id: await this.works.addMeasurement(id, tid, body, user.id) };
  }

  @Delete('measurements/:mid')
  @HttpCode(204)
  async removeMeasurement(@Param() { id, mid }: TargetMeasurementParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.works.removeMeasurement(id, mid, user.id);
  }
}
