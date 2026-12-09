import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import type { DetailedReportDto, ReportPrintInput, ReportCreateInput, ReportDetailDto, ReportDraftInput, ReportSettingsDto, ReportsDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectDetailReportsService } from '../../application/services/project-detail-reports.service';
import { ProjectReportPrintService } from '../../application/services/project-report-print.service';
import { ProjectReportFilesService } from '../../application/services/project-report-files.service';
import { sendOpenedFile, sendPreviewStream } from '../../../../core/files/presentation/send-file';
import { FilesService } from '../../../../core/files/application/files.service';
import { ProjectReportsService } from '../../application/services/project-reports.service';
import { DetailReportQueryDto, reportCreatePipe, reportDraftPipe, ReportFileParams, ReportParams, reportPrintPipe, ReportPdfQueryDto, reportSettingsPipe, ReportShareBody, ReportVersionQueryDto } from '../dtos/project-reports.dtos';

/** The reports tab of a project: decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key of the action, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id')
@HiddenWithPage('projects')
export class ProjectReportsController {
  constructor(
    private readonly reports: ProjectReportsService,
    private readonly details: ProjectDetailReportsService,
    private readonly printing: ProjectReportPrintService,
    private readonly reportFiles: ProjectReportFilesService,
    private readonly files: FilesService,
  ) {}

  @Get('report-detail')
  detail(@Param() { id }: IdParam, @Query() { type }: DetailReportQueryDto, @CurrentUser() user: SessionUser): Promise<DetailedReportDto> {
    return this.details.build(id, type, user.id);
  }

  @Get('reports')
  list(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ReportsDto> {
    return this.reports.list(id, user.id);
  }

  @Post('reports')
  create(@Param() { id }: IdParam, @Body(reportCreatePipe) body: ReportCreateInput, @CurrentUser() user: SessionUser): Promise<ReportDetailDto> {
    return this.reports.create(id, body, user.id);
  }

  @Get('reports/:rid')
  get(@Param() { id, rid }: ReportParams, @Query() { version }: ReportVersionQueryDto, @CurrentUser() user: SessionUser): Promise<ReportDetailDto> {
    return this.reports.get(id, rid, version, user.id);
  }

  @Get('reports/:rid/files/:fileId/preview')
  async filePreview(@Param() { id, rid, fileId }: ReportFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.reportFiles.forTeam(id, rid, fileId, user.id);
    sendPreviewStream(res, file, await this.files.preview(file));
  }

  @Get('reports/:rid/files/:fileId/content')
  async fileContent(@Param() { id, rid, fileId }: ReportFileParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.reportFiles.forTeam(id, rid, fileId, user.id);
    sendOpenedFile(res, file, await this.files.open(file));
  }

  @Put('reports/:rid')
  save(@Param() { id, rid }: ReportParams, @Body(reportDraftPipe) body: ReportDraftInput, @CurrentUser() user: SessionUser): Promise<ReportDetailDto> {
    return this.reports.saveDraft(id, rid, body, user.id);
  }

  @Delete('reports/:rid')
  @HttpCode(204)
  async remove(@Param() { id, rid }: ReportParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.reports.remove(id, rid, user.id);
  }

  @Post('reports/:rid/issue')
  @HttpCode(200)
  issue(@Param() { id, rid }: ReportParams, @CurrentUser() user: SessionUser): Promise<ReportDetailDto> {
    return this.reports.issue(id, rid, user.id);
  }

  @Post('reports/:rid/correct')
  correct(@Param() { id, rid }: ReportParams, @CurrentUser() user: SessionUser): Promise<ReportDetailDto> {
    return this.reports.correct(id, rid, user.id);
  }

  @Get('reports/:rid/pdf')
  async pdf(@Param() { id, rid }: ReportParams, @Query() { version, lang }: ReportPdfQueryDto, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.reports.pdfOf(id, rid, { version, lang }, user.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`);
    res.setHeader('Cache-Control', 'no-store');
    res.end(file.content);
  }

  @Post('report-print/pdf')
  @HttpCode(200)
  async printPdf(@Param() { id }: IdParam, @Body(reportPrintPipe) body: ReportPrintInput, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.printing.pdfOf(id, body, user.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`);
    res.setHeader('Cache-Control', 'no-store');
    res.end(file.content);
  }

  @Post('report-print/save-to-files')
  @HttpCode(204)
  async printSave(@Param() { id }: IdParam, @Body(reportPrintPipe) body: ReportPrintInput, @CurrentUser() user: SessionUser): Promise<void> {
    await this.printing.saveToFiles(id, body, user.id);
  }

  @Post('reports/:rid/save-to-files')
  @HttpCode(204)
  async saveToFiles(@Param() { id, rid }: ReportParams, @Query() { version }: ReportVersionQueryDto, @CurrentUser() user: SessionUser): Promise<void> {
    await this.reports.saveToFiles(id, rid, version, user.id);
  }

  @Put('reports/:rid/share')
  share(@Param() { id, rid }: ReportParams, @Body() body: ReportShareBody, @CurrentUser() user: SessionUser): Promise<ReportDetailDto> {
    return this.reports.setShared(id, rid, body.shared, user.id);
  }

  @Get('report-settings')
  settings(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ReportSettingsDto> {
    return this.reports.settings(id, user.id);
  }

  @Put('report-settings')
  saveSettings(@Param() { id }: IdParam, @Body(reportSettingsPipe) body: ReportSettingsDto, @CurrentUser() user: SessionUser): Promise<ReportSettingsDto> {
    return this.reports.saveSettings(id, body, user.id);
  }
}
