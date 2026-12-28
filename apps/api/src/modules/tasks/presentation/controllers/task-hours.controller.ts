import { CorePermission, type TaskCalendarDto, type TaskHoursOptionsDto, type TaskHoursPageDto } from '@arweqah-platform/shared';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { Access, HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { TaskViewerFactory } from '../../application/policies/task-viewer';
import { TaskHoursService } from '../../application/services/task-hours.service';
import { TaskCalendarQueryDto, TaskHoursQueryDto } from '../dtos/tasks.dtos';

/** The working hours page (FR-301). Time is logged on a task by its own route (`POST /tasks/:id/time`). */
@ApiTags('tasks')
@Controller('tasks/hours')
@HiddenWithPage('tasks-hours')
export class TaskHoursController {
  constructor(private readonly hours: TaskHoursService, private readonly viewers: TaskViewerFactory) {}

  @Get()
  @RequirePermission(CorePermission.TasksHoursView)
  async page(@Access() ctx: AccessContext, @Query() query: TaskHoursQueryDto): Promise<TaskHoursPageDto> {
    return this.hours.page(await this.viewers.of(ctx), query);
  }

  @Get('calendar')
  @RequirePermission(CorePermission.TasksHoursView)
  async calendar(@Access() ctx: AccessContext, @Query() query: TaskCalendarQueryDto): Promise<TaskCalendarDto> {
    return this.hours.calendar(await this.viewers.of(ctx), query);
  }

  @Get('options')
  @RequirePermission(CorePermission.TasksHoursView)
  async options(@Access() ctx: AccessContext): Promise<TaskHoursOptionsDto> {
    return this.hours.options(await this.viewers.of(ctx));
  }
}
