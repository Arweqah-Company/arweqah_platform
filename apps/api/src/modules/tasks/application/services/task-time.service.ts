import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { riyadhToday, type DayTimeInput, type MyTimeEntryDto, type TaskDto, type TimeEntryInput } from '@arweqah-platform/shared';
import { Clock } from '../../../../common/application/clock';
import { TransactionRunner, type TransactionContext } from '../../../../common/application/transaction-runner';
import { ForbiddenError } from '../../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { TaskMaintenanceRepository } from '../../domain/contracts/task-maintenance.repository';
import { TaskRepository } from '../../domain/contracts/task.repository';
import { TaskBackdateTooFarError, TaskNotFoundError, TaskTimeBeforeCreatedError } from '../../domain/errors/task.errors';
import { isWorkedOnAllowed } from '../../domain/rules/task-dates.rules';
import type { TaskRow, TaskViewer } from '../../domain/types/task.types';
import { TASK_AUDIT } from '../messages/task.messages';
import { TaskAccessPolicy } from '../policies/task-access.policy';
import { TaskNotifier } from './task-notifier.service';
import { TaskPolicyService } from './task-policy.service';
import { TasksService } from './tasks.service';

/** The assignee logs the time they worked, up to the policy's back-dating days; passing the estimate tells the assignee and whoever gave the task, once. */
@Injectable()
export class TaskTimeService {
  constructor(
    private readonly tasks: TaskRepository,
    private readonly maintenance: TaskMaintenanceRepository,
    private readonly access: TaskAccessPolicy,
    private readonly policies: TaskPolicyService,
    private readonly notifier: TaskNotifier,
    private readonly details: TasksService,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
    private readonly events: EventEmitter2,
  ) {}

  async log(viewer: TaskViewer, id: string, input: TimeEntryInput): Promise<TaskDto> {
    const task = await this.loggable(viewer, id);
    const workedOn = await this.allowedDay(task, input.workedOn);
    await this.tx.run(async (tx) => {
      await this.addEntry(task, viewer.userId, { minutes: input.minutes, workedOn }, tx);
    });
    this.audit(viewer.userId, id, TASK_AUDIT.timeLogged, input.minutes);
    return this.details.get(viewer, id);
  }

  /** My own entries on the task, each saying whether it may still be changed (FR-300). */
  async mine(viewer: TaskViewer, id: string): Promise<MyTimeEntryDto[]> {
    const task = await this.viewable(viewer, id);
    const [entries, window] = await Promise.all([this.tasks.timeEntries(id, viewer.userId), this.window(task)]);
    const open = this.access.abilities(viewer, task).logTime;
    return entries.map((e) => ({ ...e, editable: open && e.workedOn >= riyadhToday(task.createdAt) && isWorkedOnAllowed(e.workedOn, window.today, window.days) }));
  }

  async change(viewer: TaskViewer, id: string, entryId: string, input: TimeEntryInput): Promise<TaskDto> {
    const task = await this.loggable(viewer, id);
    const entry = await this.editable(viewer, task, entryId);
    const workedOn = await this.allowedDay(task, input.workedOn ?? entry.workedOn);
    await this.tx.run(async (tx) => {
      await this.tasks.updateTime(entryId, { minutes: input.minutes, workedOn }, tx);
      await this.warnIfOverEstimate(task, tx);
    });
    this.audit(viewer.userId, id, TASK_AUDIT.timeUpdated, input.minutes);
    return this.details.get(viewer, id);
  }

  /** All my time of one day on the task becomes this much; 0 clears it (the week grid). */
  async setDay(viewer: TaskViewer, id: string, { workedOn, minutes }: DayTimeInput): Promise<void> {
    const task = await this.loggable(viewer, id);
    await this.allowedDay(task, workedOn);
    const old = (await this.tasks.timeEntries(id, viewer.userId)).filter((e) => e.workedOn === workedOn);
    if (old.reduce((sum, e) => sum + e.minutes, 0) === minutes) return;
    await this.tx.run(async (tx) => {
      for (const entry of old) await this.tasks.deleteTime(entry.id, tx);
      if (minutes > 0) await this.addEntry(task, viewer.userId, { minutes, workedOn }, tx);
    });
    this.audit(viewer.userId, id, TASK_AUDIT.timeUpdated, minutes);
  }

  async remove(viewer: TaskViewer, id: string, entryId: string): Promise<void> {
    const task = await this.loggable(viewer, id);
    const entry = await this.editable(viewer, task, entryId);
    await this.tx.run((tx) => this.tasks.deleteTime(entryId, tx));
    this.audit(viewer.userId, id, TASK_AUDIT.timeDeleted, entry.minutes);
  }

  private async addEntry(task: TaskRow, userId: string, entry: { minutes: number; workedOn: string }, tx: TransactionContext): Promise<void> {
    await this.tasks.addTime({ taskId: task.id, userId, ...entry }, tx);
    await this.tasks.appendEvent({ taskId: task.id, type: 'time_logged', actorUserId: userId, note: String(entry.minutes) }, tx);
    await this.warnIfOverEstimate(task, tx);
  }

  private async viewable(viewer: TaskViewer, id: string): Promise<TaskRow> {
    const row = await this.tasks.find(id, viewer.userId);
    this.access.assertCanView(viewer, row);
    return row as TaskRow;
  }

  private async loggable(viewer: TaskViewer, id: string): Promise<TaskRow> {
    const task = await this.viewable(viewer, id);
    if (!this.access.abilities(viewer, task).logTime) throw new ForbiddenError();
    return task;
  }

  private async window(task: TaskRow): Promise<{ today: string; days: number }> {
    const policy = await this.policies.forCompany(task.companyId);
    return { today: riyadhToday(this.clock.now()), days: policy.backdateDays };
  }

  private async allowedDay(task: TaskRow, day?: string): Promise<string> {
    const { today, days } = await this.window(task);
    const workedOn = day ?? today;
    if (!isWorkedOnAllowed(workedOn, today, days)) throw new TaskBackdateTooFarError(days);
    const createdOn = riyadhToday(task.createdAt);
    if (workedOn < createdOn) throw new TaskTimeBeforeCreatedError(createdOn);
    return workedOn;
  }

  /** One of my own entries whose day is still inside the window. */
  private async editable(viewer: TaskViewer, task: TaskRow, entryId: string) {
    const entry = (await this.tasks.timeEntries(task.id, viewer.userId)).find((e) => e.id === entryId);
    if (!entry) throw new TaskNotFoundError();
    await this.allowedDay(task, entry.workedOn);
    return entry;
  }

  private async warnIfOverEstimate(task: TaskRow, tx: TransactionContext): Promise<void> {
    if (task.estimateMinutes === null || (await this.tasks.loggedMinutes(task.id, tx)) <= task.estimateMinutes) return;
    if (await this.maintenance.claimEstimateNotice(task.id, tx)) await this.notifier.send({ kind: 'estimateExceeded', task, recipients: [task.assigneeUserId, task.creatorUserId], tx });
  }

  private audit(actorId: string, entityId: string, action: string, minutes: number): void {
    const event: AuditEvent = { actorId, action, entityType: 'task', entityId, changes: { minutes } };
    this.events.emit(AUDIT_EVENT, event);
  }
}
