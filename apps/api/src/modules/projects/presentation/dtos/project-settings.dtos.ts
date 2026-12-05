import { createZodDto } from 'nestjs-zod';
import { invoiceSettingsSchema, projectSettingsSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class ProjectSettingsBody extends createZodDto(projectSettingsSchema) {}
export class InvoiceSettingsBody extends createZodDto(invoiceSettingsSchema) {}
export class RestoreParams extends createZodDto(z.object({ id: z.uuid(), kind: z.enum(['stakeholder', 'file']), itemId: z.uuid() })) {}
