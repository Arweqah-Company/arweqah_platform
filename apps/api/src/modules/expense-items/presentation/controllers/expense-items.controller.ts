import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CorePermission, type ExpenseItemDto, type ExpenseStatsDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { ExpenseItemsService } from '../../application/services/expense-items.service';
import { CreateExpenseItemBody, UpdateExpenseItemBody } from '../dtos/expense-item.dtos';

@ApiTags('expense-items')
@Controller('expense-items')
@HiddenWithPage('expense-items')
export class ExpenseItemsController {
  constructor(private readonly items: ExpenseItemsService) {}

  @Get()
  @RequirePermission(CorePermission.ExpenseItemsView)
  list(): Promise<ExpenseItemDto[]> {
    return this.items.list();
  }

  @Get(':id/stats')
  @RequirePermission(CorePermission.ExpenseItemsStats)
  stats(@Param() { id }: IdParam): Promise<ExpenseStatsDto> {
    return this.items.stats(id);
  }

  @Post()
  @RequirePermission(CorePermission.ExpenseItemsCreate)
  create(@Body() body: CreateExpenseItemBody, @CurrentUser() user: SessionUser): Promise<ExpenseItemDto> {
    return this.items.create(body, user.id);
  }

  @Put(':id')
  @RequirePermission(CorePermission.ExpenseItemsUpdate)
  update(@Param() { id }: IdParam, @Body() body: UpdateExpenseItemBody, @CurrentUser() user: SessionUser): Promise<ExpenseItemDto> {
    return this.items.update(id, body, user.id);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(CorePermission.ExpenseItemsDelete)
  async remove(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<void> {
    await this.items.remove(id, user.id);
  }
}
