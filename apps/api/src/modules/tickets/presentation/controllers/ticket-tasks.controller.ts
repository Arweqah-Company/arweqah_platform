import { CorePermission, type LinkedTasksDto, type PersonRefDto } from '@arweqah-platform/shared';
import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IdParam } from '../../../../common/presentation/zod-query';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { Access, HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { TicketTasksService } from '../../application/services/ticket-tasks.service';
import { LinkedTaskBody, MentionablesQueryDto } from '../dtos/tickets.dtos';

/** The tasks of a ticket (FR-298). */
@ApiTags('tickets')
@Controller('tickets/:id/tasks')
@HiddenWithPage('tickets')
export class TicketTasksController {
  constructor(private readonly tasks: TicketTasksService) {}

  @Get()
  @RequirePermission(CorePermission.TicketsView)
  list(@Access() ctx: AccessContext, @Param() { id }: IdParam): Promise<LinkedTasksDto> {
    return this.tasks.list(ctx, id);
  }

  @Get('assignees')
  @RequirePermission(CorePermission.TicketsCreateTask)
  assignees(@Access() ctx: AccessContext, @Param() { id }: IdParam, @Query() { search }: MentionablesQueryDto): Promise<PersonRefDto[]> {
    return this.tasks.assignees(ctx, id, search);
  }

  @Post()
  @RequirePermission(CorePermission.TicketsCreateTask)
  create(@Access() ctx: AccessContext, @Param() { id }: IdParam, @Body() body: LinkedTaskBody): Promise<LinkedTasksDto> {
    return this.tasks.create(ctx, id, body);
  }
}
