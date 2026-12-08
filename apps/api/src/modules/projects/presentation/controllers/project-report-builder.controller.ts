import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { CustomReportResultDto, ReportDefinition, ReportSourceDto, SavedReportDto, SavedReportInput, SavedReportsDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectReportBuilderService } from '../../application/services/project-report-builder.service';
import { customReportRunPipe, SavedReportParams, savedReportPipe } from '../dtos/project-reports.dtos';

/** The custom report builder of a project: decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key of the action and of the source read, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id')
@HiddenWithPage('projects')
export class ProjectReportBuilderController {
  constructor(private readonly builder: ProjectReportBuilderService) {}

  @Get('report-builder/sources')
  sources(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ReportSourceDto[]> {
    return this.builder.available(id, user.id);
  }

  @Post('report-builder/run')
  @HttpCode(200)
  run(@Param() { id }: IdParam, @Body(customReportRunPipe) body: ReportDefinition, @CurrentUser() user: SessionUser): Promise<CustomReportResultDto> {
    return this.builder.run(id, body, user.id);
  }

  @Get('saved-reports')
  list(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<SavedReportsDto> {
    return this.builder.list(id, user.id);
  }

  @Post('saved-reports')
  create(@Param() { id }: IdParam, @Body(savedReportPipe) body: SavedReportInput, @CurrentUser() user: SessionUser): Promise<SavedReportDto> {
    return this.builder.create(id, body, user.id);
  }

  @Put('saved-reports/:sid')
  update(@Param() { id, sid }: SavedReportParams, @Body(savedReportPipe) body: SavedReportInput, @CurrentUser() user: SessionUser): Promise<SavedReportDto> {
    return this.builder.update(id, sid, body, user.id);
  }

  @Delete('saved-reports/:sid')
  @HttpCode(204)
  async remove(@Param() { id, sid }: SavedReportParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.builder.remove(id, sid, user.id);
  }
}
