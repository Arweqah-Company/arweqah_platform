import { createZodDto } from 'nestjs-zod';
import { appendPaymentsSchema, savePaymentsSchema } from '@arweqah-platform/shared';

export class SavePaymentsBody extends createZodDto(savePaymentsSchema) {}
export class AppendPaymentsBody extends createZodDto(appendPaymentsSchema) {}
