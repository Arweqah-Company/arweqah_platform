import { z } from 'zod';
import { localizedNameSchema } from '../common/localized';
import { paginationQuerySchema, type Paginated } from '../common/pagination';
import {
  MAX_TASK_FILES,
  MAX_TASK_TEXT,
  OBJECTION_REASONS,
  TASK_GROUPINGS,
  TASK_POLICY_LIMITS,
  TASK_PRIORITIES,
  TASK_RECURRENCES,
  TASK_SORT_KEYS,
  TASK_STATUSES,
  TASK_TABS,
  type ObjectionReason,
  type TaskFileKind,
  type ObjectionStatus,
  type TaskEventType,
  type TaskPriority,
  type TaskRecurrence,
  type TaskSource,
  type TaskStatus,
  type TaskPolicyKey,
} from './statuses';

const text = (max: number) => z.string().trim().max(max);
/** Ids of files the sender uploaded first (`POST /files`); the API checks they are theirs. */
const fileIds = z.array(z.uuid()).max(MAX_TASK_FILES).default([]);
const policyNumber = (key: TaskPolicyKey) => z.number().int().min(TASK_POLICY_LIMITS[key].min).max(TASK_POLICY_LIMITS[key].max);

// ------------------------------------------------------------------ inputs

/** What a task belongs to (FR-299): a ticket, a project, or nothing. */
export const TASK_LINK_KINDS = ['ticket', 'project', 'none'] as const;
export type TaskLinkKind = (typeof TASK_LINK_KINDS)[number];
/** The kinds of thing inside a project a task may be linked to (FR-299). */
export const PROJECT_ITEM_KINDS = ['plan', 'target', 'record', 'request'] as const;
export type ProjectItemKind = (typeof PROJECT_ITEM_KINDS)[number];

export const createTaskSchema = z.strictObject({
  title: text(200).min(1),
  description: text(MAX_TASK_TEXT).default(''),
  /** The user who must do it; empty = the creator (the task then waits for approval, unless it is personal). */
  assigneeUserId: z.uuid().optional(),
  /** ISO date; empty = today. */
  dueDate: z.iso.date().optional(),
  priority: z.enum(TASK_PRIORITIES).default('medium'),
  estimateMinutes: z.number().int().min(1).max(100_000).nullable().optional(),
  tagId: z.uuid().nullable().optional(),
  urgent: z.boolean().default(false),
  needsReview: z.boolean().default(false),
  /** A personal task: only for the person, no approval, no review, no followers, and their manager does not see it. */
  personal: z.boolean().default(false),
  recurrence: z.enum(TASK_RECURRENCES).default('none'),
  /** Last date a recurring task may repeat. */
  recurrenceEnd: z.iso.date().nullable().optional(),
  /** Reference files kept with the task (needs `tasks.file_add`). */
  fileIds,
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

/** A task made from a ticket or a project: the place gives the rest. */
export const linkedTaskSchema = createTaskSchema.pick({ title: true, description: true, dueDate: true, priority: true, estimateMinutes: true }).extend({ assigneeUserId: z.uuid() });
export type LinkedTaskInput = z.infer<typeof linkedTaskSchema>;

/** One thing inside a project a task may belong to (FR-299أ). */
export const projectItemRefSchema = z.strictObject({ kind: z.enum(PROJECT_ITEM_KINDS), id: z.uuid() });
export type ProjectItemRef = z.infer<typeof projectItemRefSchema>;
export const projectTaskSchema = linkedTaskSchema.extend({ item: projectItemRefSchema.nullable().optional() });
export type ProjectTaskInput = z.infer<typeof projectTaskSchema>;
export const projectTaskItemSchema = z.strictObject({ item: projectItemRefSchema.nullable() });
export type ProjectTaskItemInput = z.infer<typeof projectTaskItemSchema>;
export interface ProjectItemOptionDto {
  kind: ProjectItemKind;
  id: string;
  title: string;
}

/** Editable fields; a change of assignee is a new assignment and goes through the assignment rules again. */
export const updateTaskSchema = z.strictObject({
  title: text(200).min(1).optional(),
  description: text(MAX_TASK_TEXT).optional(),
  dueDate: z.iso.date().optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  estimateMinutes: z.number().int().min(1).max(100_000).nullable().optional(),
  tagId: z.uuid().nullable().optional(),
  urgent: z.boolean().optional(),
  needsReview: z.boolean().optional(),
  revision: z.number().int().min(1),
});
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

/** Moving a task: the board and the buttons send this and nothing else. */
export const transitionTaskSchema = z.strictObject({
  to: z.enum(TASK_STATUSES),
  revision: z.number().int().min(1),
  /** Required when sending a task back from review; optional elsewhere. */
  note: text(MAX_TASK_TEXT).optional(),
  /** The real day the work ended, for finishing a task late (at most the back-dating days before today). */
  completedOn: z.iso.date().optional(),
  /** Delivery files handed in with the move «in progress → done / awaiting review» (needs `tasks.file_deliver`). */
  fileIds,
});
export type TransitionTaskInput = z.infer<typeof transitionTaskSchema>;

/** Files added to a task that already exists: reference files (`/files`) or delivery files (`/deliveries`). */
export const addTaskFilesSchema = z.strictObject({ fileIds: fileIds.refine((ids) => ids.length > 0, 'At least one file') });
export type AddTaskFilesInput = z.infer<typeof addTaskFilesSchema>;

export const decideTaskSchema = z.strictObject({ revision: z.number().int().min(1), note: text(MAX_TASK_TEXT).optional() });
export type DecideTaskInput = z.infer<typeof decideTaskSchema>;

export const objectTaskSchema = z.strictObject({ reason: z.enum(OBJECTION_REASONS), note: text(1000).optional() });
export type ObjectTaskInput = z.infer<typeof objectTaskSchema>;

/** Accepting an objection gives the task to somebody else: `newAssigneeUserId` says who (the API checks the giver may give it to them). */
export const answerObjectionSchema = z.strictObject({ accept: z.boolean(), note: text(1000).optional(), newAssigneeUserId: z.uuid().optional() });
export type AnswerObjectionInput = z.infer<typeof answerObjectionSchema>;

export const timeEntrySchema = z.strictObject({
  minutes: z.number().int().min(1).max(1440),
  /** ISO date; empty = today. May go back only as far as the policy's back-dating days. */
  workedOn: z.iso.date().optional(),
});
export type TimeEntryInput = z.infer<typeof timeEntrySchema>;

/** The week grid: all my time of one day on a task, replaced by this; 0 clears the day (FR-301). */
export const dayTimeSchema = z.strictObject({ workedOn: z.iso.date(), minutes: z.number().int().min(0).max(1440) });
export type DayTimeInput = z.infer<typeof dayTimeSchema>;

/** A week or a month of days, at most six weeks. */
export const taskCalendarQuerySchema = z
  .strictObject({ from: z.iso.date(), to: z.iso.date() })
  .refine((q) => q.to >= q.from && Date.parse(q.to) - Date.parse(q.from) <= 41 * 86_400_000, { path: ['to'] });
export type TaskCalendarQuery = z.infer<typeof taskCalendarQuerySchema>;

export interface TaskCalendarRowDto {
  id: string;
  number: string;
  title: string;
  link: TaskLinkDto | null;
  status: (typeof TASK_STATUSES)[number];
  canOpen: boolean;
  canLogTime: boolean;
  /** The day the task was added: no time before it. */
  addedOn: string;
  /** The earliest day that still takes time (the day it was added, or the company's back-dating days). */
  firstDay: string;
  /** My minutes of each day in the range; days without time are absent. */
  days: Record<string, number>;
}
export interface TaskCalendarDto {
  today: string;
  tasks: TaskCalendarRowDto[];
}
/** One of my own entries on a task; `editable` while the day is inside the back-dating window and the task still takes time (FR-300). */
export interface MyTimeEntryDto {
  id: string;
  minutes: number;
  workedOn: string;
  editable: boolean;
}

const optionalBoolean = z.enum(['true', 'false']).transform((v) => v === 'true').optional();

export const tasksQuerySchema = paginationQuerySchema.extend({
  tab: z.enum(TASK_TABS).default('assigned'),
  status: z.enum(TASK_STATUSES).optional(),
  /** Only open tasks (everything but done and rejected); the page opens with this on. */
  openOnly: optionalBoolean,
  priority: z.enum(TASK_PRIORITIES).optional(),
  assigneeId: z.uuid().optional(),
  tagId: z.uuid().optional(),
  stale: optionalBoolean,
  overdue: optionalBoolean,
  /** Only my personal tasks. */
  personal: optionalBoolean,
  /** What the task belongs to. */
  linkedTo: z.enum(TASK_LINK_KINDS).optional(),
  /** The archive instead of the live tasks. */
  archived: optionalBoolean,
  groupBy: z.enum(TASK_GROUPINGS).optional(),
  sort: z.enum(TASK_SORT_KEYS).default('dueDate'),
  dir: z.enum(['asc', 'desc']).default('asc'),
});
export type TasksQuery = z.infer<typeof tasksQuerySchema>;

/** The team page: direct reports or everyone below the person in the structure. */
/** The working hours list (FR-301): which tasks, and the days whose hours are summed. */
export const taskHoursQuerySchema = paginationQuerySchema.extend({
  status: z.enum(TASK_STATUSES).optional(),
  linkedTo: z.enum(TASK_LINK_KINDS).optional(),
  assigneeId: z.uuid().optional(),
  unitId: z.uuid().optional(),
  companyId: z.uuid().optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  /** Only tasks with hours in the period. */
  logged: optionalBoolean,
});
export type TaskHoursQuery = z.infer<typeof taskHoursQuerySchema>;
export interface TaskHoursRowDto {
  id: string;
  number: string;
  title: string;
  assignee: { id: string; name: string };
  status: (typeof TASK_STATUSES)[number];
  link: TaskLinkDto | null;
  estimateMinutes: number | null;
  /** Hours of the chosen days; all of them when no days are chosen. */
  periodMinutes: number;
  totalMinutes: number;
  canOpen: boolean;
  canLogTime: boolean;
}
export interface TaskHoursPageDto {
  items: TaskHoursRowDto[];
  total: number;
  page: number;
  pageSize: number;
  /** The hours of the chosen days over every task the filters match, not only this page. */
  periodMinutes: number;
}
export interface TaskHoursOptionsDto {
  people: { id: string; name: string }[];
  units: { id: string; nameAr: string; nameEn: string }[];
  companies: { id: string; nameAr: string; nameEn: string }[];
}

export const teamTasksQuerySchema = tasksQuerySchema.omit({ tab: true }).extend({ reach: z.enum(['direct', 'all']).default('direct') });
export type TeamTasksQuery = z.infer<typeof teamTasksQuerySchema>;

/** The matrix: my own open tasks, or those of the people my matrix key reaches. */
export const taskMatrixQuerySchema = z.strictObject({ scope: z.enum(['mine', 'team']).default('mine') });
export type TaskMatrixQuery = z.infer<typeof taskMatrixQuerySchema>;

export const taskTagInputSchema = z.strictObject({ orgNodeId: z.uuid(), ...localizedNameSchema, isActive: z.boolean().default(true) });
export type TaskTagInput = z.infer<typeof taskTagInputSchema>;

export const taskPolicyInputSchema = z.strictObject({
  objectionWorkingDays: policyNumber('objectionWorkingDays'),
  staleDays: policyNumber('staleDays'),
  backdateDays: policyNumber('backdateDays'),
  urgentDays: policyNumber('urgentDays'),
  reminderDaysBefore: policyNumber('reminderDaysBefore'),
  digestWeekday: policyNumber('digestWeekday'),
  standaloneRetentionDays: policyNumber('standaloneRetentionDays'),
  commentMaxFiles: policyNumber('commentMaxFiles'),
  commentEditMinutes: policyNumber('commentEditMinutes'),
  commentLockDays: policyNumber('commentLockDays'),
});
export type TaskPolicyInput = z.infer<typeof taskPolicyInputSchema>;

// ------------------------------------------------------------------ read models

/** The ticket or project a task belongs to, and the item of the project when linked to one. */
export interface TaskLinkDto {
  kind: 'ticket' | 'project';
  id: string;
  /** The ticket's number (`TKT-000001`); null for a project. */
  number: string | null;
  title: string;
  item: { kind: ProjectItemKind; id: string; title: string } | null;
}

/** A task as the ticket or the project it belongs to shows it. */
export interface LinkedTaskDto {
  id: string;
  number: string;
  title: string;
  assignee: { id: string; name: string };
  status: (typeof TASK_STATUSES)[number];
  priority: (typeof TASK_PRIORITIES)[number];
  dueDate: string;
  estimateMinutes: number | null;
  loggedMinutes: number;
  item: TaskLinkDto['item'];
  /** When and by whom it was added: the ticket's log lists it (FR-305). */
  createdAt: string;
  createdBy: { id: string; name: string };
  /** The viewer may open the task itself, and may log time on it. */
  canOpen: boolean;
  canLogTime: boolean;
}

export interface LinkedTasksDto {
  items: LinkedTaskDto[];
  totalMinutes: number;
  /** Tasks that are neither done nor rejected. */
  openCount: number;
}

export interface TaskPersonDto {
  id: string;
  name: string;
}

export interface TaskTagDto {
  id: string;
  orgNodeId: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
}

/** Computed from the data every time; never stored. */
export interface TaskFlagsDto {
  urgent: boolean;
  overdue: boolean;
  stale: boolean;
  objected: boolean;
}

export interface TaskListItemDto {
  link: TaskLinkDto | null;
  id: string;
  number: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  estimateMinutes: number | null;
  assignee: TaskPersonDto;
  creator: TaskPersonDto;
  tag: TaskTagDto | null;
  flags: TaskFlagsDto;
  needsReview: boolean;
  /** Private to its owner: no approval, no review, nobody else sees it. */
  personal: boolean;
  source: TaskSource;
  archivedAt: string | null;
  revision: number;
}

export type TasksPageDto = Paginated<TaskListItemDto> & { groupBy: TaskListGrouping | null };
export type TaskListGrouping = (typeof TASK_GROUPINGS)[number];

export interface TaskEventDto {
  id: string;
  type: TaskEventType;
  actor: TaskPersonDto | null;
  fromStatus: TaskStatus | null;
  toStatus: TaskStatus | null;
  note: string | null;
  createdAt: string;
}

export interface TaskObjectionDto {
  id: string;
  reason: ObjectionReason;
  note: string | null;
  status: ObjectionStatus;
  raisedBy: TaskPersonDto;
  expiresAt: string;
}

/** What the viewer may do with this task right now; the screen shows only these. The API checks again on every request. */
export interface TaskAbilitiesDto {
  moveTo: TaskStatus[];
  edit: boolean;
  approve: boolean;
  object: boolean;
  answerObjection: boolean;
  resubmit: boolean;
  follow: boolean;
  /** The viewer may add followers to the task and remove them (`tasks.followers_manage`: as its assignee or giver, or inside the scope). */
  manageFollowers: boolean;
  logTime: boolean;
  restore: boolean;
  /** The viewer may delete the task (hide it from everyone): the key `tasks.delete`, as its giver or inside its scope. */
  delete: boolean;
  /** Add reference files (`tasks.file_add`, on a task they may edit). */
  addFiles: boolean;
  /** Hand in delivery files (`tasks.file_deliver`, the doer, while the work is under way or in review). */
  deliverFiles: boolean;
}

/** A file kept with a task, as its page lists it. */
export interface TaskFileDto {
  id: string;
  name: string;
  size: number;
  contentType: string;
  kind: TaskFileKind;
  addedBy: TaskPersonDto;
  addedAt: string;
  /** The viewer may take it off the task (`tasks.file_remove`, and they added it or may edit the task). */
  canRemove: boolean;
}

export interface TaskDto extends TaskListItemDto {
  description: string;
  /** Somebody marked it urgent by hand (the flag also turns on by itself when the task is due soon or overdue). */
  urgentMarked: boolean;
  reviewer: TaskPersonDto | null;
  approver: TaskPersonDto | null;
  recurrence: TaskRecurrence;
  recurrenceEnd: string | null;
  completedAt: string | null;
  loggedMinutes: number;
  isFollowing: boolean;
  followers: number;
  objection: TaskObjectionDto | null;
  events: TaskEventDto[];
  files: TaskFileDto[];
  abilities: TaskAbilitiesDto;
}

/** What the "new task" form shows before saving. */
export interface TaskAssigneeOptionDto {
  id: string;
  name: string;
  /** Who must approve if the task is for oneself (null when nobody has to). */
  isSelf: boolean;
}

export interface TaskFormOptionsDto {
  assignees: TaskAssigneeOptionDto[];
  tags: TaskTagDto[];
  /** The person who approves a task the viewer gives themselves (their direct manager); null = approved at once. */
  approver: TaskPersonDto | null;
}

/** A tag as the tags page shows it: with the department that keeps it. */
export interface TaskTagAdminDto extends TaskTagDto {
  departmentNameAr: string;
  departmentNameEn: string;
}

export interface TaskDepartmentOptionDto {
  id: string;
  /** The unit above, or null at the top of the structure. */
  parentId: string | null;
  nameAr: string;
  nameEn: string;
  pathAr: string;
  pathEn: string;
}

export interface TaskPolicyDto extends TaskPolicyInput {
  companyId: string;
}

/** The numbers on the home page and the lists that open from them. */
export interface TaskSummaryDto {
  open: number;
  overdue: number;
  dueSoon: number;
  doneRecently: number;
  /** Share (0-100) of the tasks finished in the last 30 days that were finished by their due date; null with none finished. */
  onTimeRate: number | null;
  awaitingMyReview: number;
  awaitingMyApproval: number;
  byStatus: Partial<Record<TaskStatus, number>>;
  current: TaskListItemDto[];
  team: { overdue: number; stale: number; doneThisWeek: number } | null;
}

export const MATRIX_QUADRANTS = ['important_urgent', 'important_not_urgent', 'normal_urgent', 'normal_not_urgent'] as const;
export type MatrixQuadrant = (typeof MATRIX_QUADRANTS)[number];

/** Four squares: is the task important (high priority) and is it urgent (due soon, overdue, or marked). */
export interface TaskMatrixDto {
  quadrants: { key: MatrixQuadrant; total: number; items: TaskListItemDto[] }[];
}
