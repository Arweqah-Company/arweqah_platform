import { createZodDto } from 'nestjs-zod';
import { addFileEntrySchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class AddFileEntryBody extends createZodDto(addFileEntrySchema) {}
export class DocumentParams extends createZodDto(z.object({ id: z.uuid(), code: z.string().regex(/^\d{1,2}\.\d{1,3}$/) })) {}
export class EntryParams extends createZodDto(z.object({ id: z.uuid(), entryId: z.uuid() })) {}
export class RequiredBody extends createZodDto(z.strictObject({ required: z.boolean() })) {}
