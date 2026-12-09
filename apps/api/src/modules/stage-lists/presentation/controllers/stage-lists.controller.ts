import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CorePermission, type StageListDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { StageListsService } from '../../application/services/stage-lists.service';
import { StageListBody } from '../dtos/stage-list.dtos';

@ApiTags('stage-lists')
@Controller('stage-lists')
@HiddenWithPage('stage-lists')
export class StageListsController {
  constructor(private readonly lists: StageListsService) {}

  @Get()
  @RequirePermission(CorePermission.StageListsView)
  list(): Promise<StageListDto[]> {
    return this.lists.list();
  }

  @Post()
  @RequirePermission(CorePermission.StageListsCreate)
  create(@Body() body: StageListBody, @CurrentUser() user: SessionUser): Promise<StageListDto> {
    return this.lists.create(body, user.id);
  }

  @Put(':id')
  @RequirePermission(CorePermission.StageListsUpdate)
  update(@Param() { id }: IdParam, @Body() body: StageListBody, @CurrentUser() user: SessionUser): Promise<StageListDto> {
    return this.lists.update(id, body, user.id);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(CorePermission.StageListsDelete)
  async remove(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<void> {
    await this.lists.remove(id, user.id);
  }
}
