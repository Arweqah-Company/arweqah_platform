import { createZodDto } from 'nestjs-zod';
import { assignProjectRequestSchema, attachProjectRequestFileSchema, cancelProjectRequestSchema, changeRequestDueSchema, createProjectRequestSchema, respondProjectRequestSchema, shareProjectRequestSchema, updateProjectRequestSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class CreateRequestBody extends createZodDto(createProjectRequestSchema) {}
export class UpdateRequestBody extends createZodDto(updateProjectRequestSchema) {}
export class ChangeDueBody extends createZodDto(changeRequestDueSchema) {}
export class RespondBody extends createZodDto(respondProjectRequestSchema) {}
export class ShareBody extends createZodDto(shareProjectRequestSchema) {}
export class AssignBody extends createZodDto(assignProjectRequestSchema) {}
export class CancelBody extends createZodDto(cancelProjectRequestSchema) {}
export class AttachBody extends createZodDto(attachProjectRequestFileSchema) {}
export class RequestParams extends createZodDto(z.object({ id: z.uuid(), requestId: z.uuid() })) {}
export class RequestFileParams extends createZodDto(z.object({ id: z.uuid(), requestId: z.uuid(), entryId: z.uuid() })) {}
