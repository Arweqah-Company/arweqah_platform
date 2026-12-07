import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { RecordDetailDto, RecordInput, RecordsDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectRecordsService } from '../../application/services/project-records.service';
import { ActionParams, CloseRiskBody, recordBodyPipe, RecordListQueryDto, RecordParams } from '../dtos/project-records.dtos';

/** The records tab of a project: decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key of the action and of the record's kind, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id/records')
@HiddenWithPage('projects')
export class ProjectRecordsController {
  constructor(private readonly records: ProjectRecordsService) {}

  @Get()
  list(@Param() { id }: IdParam, @Query() query: RecordListQueryDto, @CurrentUser() user: SessionUser): Promise<RecordsDto> {
    return this.records.list(id, query, user.id);
  }

  @Post()
  create(@Param() { id }: IdParam, @Body(recordBodyPipe) body: RecordInput, @CurrentUser() user: SessionUser): Promise<RecordDetailDto> {
    return this.records.create(id, body, user.id);
  }

  @Get(':rid')
  get(@Param() { id, rid }: RecordParams, @CurrentUser() user: SessionUser): Promise<RecordDetailDto> {
    return this.records.get(id, rid, user.id);
  }

  @Put(':rid')
  update(@Param() { id, rid }: RecordParams, @Body(recordBodyPipe) body: RecordInput, @CurrentUser() user: SessionUser): Promise<RecordDetailDto> {
    return this.records.update(id, rid, body, user.id);
  }

  @Delete(':rid')
  @HttpCode(204)
  async remove(@Param() { id, rid }: RecordParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.records.remove(id, rid, user.id);
  }

  @Post(':rid/close')
  @HttpCode(200)
  close(@Param() { id, rid }: RecordParams, @Body() body: CloseRiskBody, @CurrentUser() user: SessionUser): Promise<RecordDetailDto> {
    return this.records.closeRisk(id, rid, body, user.id);
  }

  @Post(':rid/actions/:index/complete')
  @HttpCode(200)
  completeAction(@Param() { id, rid, index }: ActionParams, @CurrentUser() user: SessionUser): Promise<RecordDetailDto> {
    return this.records.completeAction(id, rid, index, user.id);
  }

  @Post(':rid/reopen')
  @HttpCode(200)
  reopen(@Param() { id, rid }: RecordParams, @CurrentUser() user: SessionUser): Promise<RecordDetailDto> {
    return this.records.reopenRisk(id, rid, user.id);
  }
}
