import { createZodDto } from 'nestjs-zod';
import { skipItemSchema, upsertStageListSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class SkipItemBody extends createZodDto(skipItemSchema) {}
export class ExtraItemBody extends createZodDto(upsertStageListSchema) {}
export class ItemParams extends createZodDto(z.object({ id: z.uuid(), itemId: z.uuid() })) {}
