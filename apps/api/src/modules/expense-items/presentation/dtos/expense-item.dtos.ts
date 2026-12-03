/** Request DTO classes: the zod schemas of packages/shared wrapped for Nest validation (one contract for the API and the web). */
import { createZodDto } from 'nestjs-zod';
import { createExpenseItemSchema, updateExpenseItemSchema } from '@arweqah-platform/shared';

export class CreateExpenseItemBody extends createZodDto(createExpenseItemSchema) {}
export class UpdateExpenseItemBody extends createZodDto(updateExpenseItemSchema) {}
