import { Injectable } from '@nestjs/common';
import { CorePermission, riyadhToday, type TaskCalendarDto, type TaskCalendarQuery, type TaskHoursOptionsDto, type TaskHoursPageDto, type TaskHoursQuery } from '@arweqah-platform/shared';
import { Clock } from '../../../../common/application/clock';
import { TaskHoursRepository } from '../../domain/contracts/task-hours.repository';
import { earliestBackdate } from '../../domain/rules/task-dates.rules';
import type { TaskRow, TaskViewer } from '../../domain/types/task.types';
import { TaskAccessPolicy } from '../policies/task-access.policy';
import { linkOf } from '../transformers/task.transformer';
import { TaskPolicyService } from './task-policy.service';

const later = (a: string, b: string): string => (a > b ? a : b);
const numberOf = (r: TaskRow): string => `TSK-${String(r.number).padStart(6, '0')}`;

/** The working hours of the tasks the viewer reaches: their own always, others as far as `tasks.hours_view` goes (FR-301). */
@Injectable()
export class TaskHoursService {
  constructor(private readonly hours: TaskHoursRepository, private readonly access: TaskAccessPolicy, private readonly policies: TaskPolicyService, private readonly clock: Clock) {}

  /** My own days only: the week grid and the calendar (FR-301). */
  async calendar(viewer: TaskViewer, range: TaskCalendarQuery): Promise<TaskCalendarDto> {
    const rows = await this.hours.calendar(viewer.userId, range);
    const today = riyadhToday(this.clock.now());
    const companies = [...new Set(rows.map((r) => r.companyId))];
    const firstDays = new Map(await Promise.all(companies.map(async (id) => [id, earliestBackdate(today, (await this.policies.forCompany(id)).backdateDays)] as const)));
    const tasks = rows.filter((r) => riyadhToday(r.createdAt) <= range.to || Object.keys(r.days).length > 0).map((r) => {
      const canOpen = this.access.relationsOf(viewer, r).length > 0 && r.archivedAt === null;
      return { id: r.id, number: numberOf(r), title: r.title, link: linkOf(r), status: r.status, canOpen, canLogTime: canOpen && this.access.abilities(viewer, r).logTime, addedOn: riyadhToday(r.createdAt), firstDay: later(riyadhToday(r.createdAt), firstDays.get(r.companyId) ?? today), days: r.days };
    });
    return { today, tasks };
  }

  async page(viewer: TaskViewer, query: TaskHoursQuery): Promise<TaskHoursPageDto> {
    const found = await this.hours.page({ ...query, viewer, scope: viewer.scopes[CorePermission.TasksHoursView] ?? null });
    const items = found.rows.map((r) => {
      const canOpen = this.access.relationsOf(viewer, r).length > 0 && r.archivedAt === null;
      return {
        id: r.id, number: numberOf(r), title: r.title, assignee: { id: r.assigneeUserId, name: r.assigneeName }, status: r.status, link: linkOf(r),
        estimateMinutes: r.estimateMinutes, periodMinutes: r.periodMinutes, totalMinutes: r.loggedMinutes, canOpen, canLogTime: canOpen && this.access.abilities(viewer, r).logTime,
      };
    });
    return { items, total: found.total, page: query.page, pageSize: query.pageSize, periodMinutes: found.periodMinutes };
  }

  options(viewer: TaskViewer): Promise<TaskHoursOptionsDto> {
    return this.hours.options(viewer, viewer.scopes[CorePermission.TasksHoursView] ?? null);
  }
}
