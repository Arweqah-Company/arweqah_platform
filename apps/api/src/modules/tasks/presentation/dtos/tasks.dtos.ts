import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import {
  addTaskFilesSchema,
  addTaskFollowersSchema,
  taskFollowerCandidatesQuerySchema,
  answerObjectionSchema,
  commentRulesInputSchema,
  createCommentSchema,
  editCommentSchema,
  reactionInputSchema,
  mentionablesQuerySchema,
  createTaskSchema,
  decideTaskSchema,
  objectTaskSchema,
  taskMatrixQuerySchema,
  taskNoticeSettingsSchema,
  taskPolicyInputSchema,
  taskTagInputSchema,
  taskCalendarQuerySchema, dayTimeSchema, taskHoursQuerySchema, tasksQuerySchema,
  teamTasksQuerySchema,
  timeEntrySchema,
  transitionTaskSchema,
  updateTaskSchema,
} from '@arweqah-platform/shared';

export class CreateTaskBody extends createZodDto(createTaskSchema) {}
export class UpdateTaskBody extends createZodDto(updateTaskSchema) {}
export class TransitionTaskBody extends createZodDto(transitionTaskSchema) {}
export class AddTaskFilesBody extends createZodDto(addTaskFilesSchema) {}
export class TaskFileParam extends createZodDto(z.strictObject({ id: z.uuid(), fileId: z.uuid() })) {}
export class DecideTaskBody extends createZodDto(decideTaskSchema) {}
export class ObjectTaskBody extends createZodDto(objectTaskSchema) {}
export class AnswerObjectionBody extends createZodDto(answerObjectionSchema) {}
export class TimeEntryBody extends createZodDto(timeEntrySchema) {}
export class AddTaskFollowersBody extends createZodDto(addTaskFollowersSchema) {}
export class TaskFollowerCandidatesQueryDto extends createZodDto(taskFollowerCandidatesQuerySchema) {}
export class TimeEntryParams extends createZodDto(z.strictObject({ id: z.uuid(), entryId: z.uuid() })) {}
export class TaskHoursQueryDto extends createZodDto(taskHoursQuerySchema) {}
export class TaskCalendarQueryDto extends createZodDto(taskCalendarQuerySchema) {}
export class DayTimeBody extends createZodDto(dayTimeSchema) {}
export class TasksQueryDto extends createZodDto(tasksQuerySchema) {}
export class TeamTasksQueryDto extends createZodDto(teamTasksQuerySchema) {}
export class MatrixQueryDto extends createZodDto(taskMatrixQuerySchema) {}
export class TaskTagBody extends createZodDto(taskTagInputSchema) {}
export class TaskNoticeSettingsBody extends createZodDto(taskNoticeSettingsSchema) {}
export class TaskPolicyBody extends createZodDto(taskPolicyInputSchema) {}
export class TaskOptionsQueryDto extends createZodDto(z.strictObject({ search: z.string().trim().max(100).optional() })) {}
export class TagsQueryDto extends createZodDto(z.strictObject({ companyId: z.uuid().optional() })) {}

export class CreateCommentBody extends createZodDto(createCommentSchema) {}
export class EditCommentBody extends createZodDto(editCommentSchema) {}
export class ReactionBody extends createZodDto(reactionInputSchema) {}
export class MentionablesQueryDto extends createZodDto(mentionablesQuerySchema) {}
export class CommentRulesBody extends createZodDto(commentRulesInputSchema) {}
export class CommentParam extends createZodDto(z.strictObject({ id: z.uuid(), commentId: z.uuid() })) {}
export class CommentFileParam extends createZodDto(z.strictObject({ id: z.uuid(), commentId: z.uuid(), fileId: z.uuid() })) {}
