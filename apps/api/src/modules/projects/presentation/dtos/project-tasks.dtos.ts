import { projectTaskItemSchema, projectTaskSchema } from '@arweqah-platform/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class ProjectTaskBody extends createZodDto(projectTaskSchema) {}
export class ProjectTaskItemBody extends createZodDto(projectTaskItemSchema) {}
export class ProjectTaskParams extends createZodDto(z.strictObject({ id: z.uuid(), taskId: z.uuid() })) {}
