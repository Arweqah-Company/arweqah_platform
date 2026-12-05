import { createZodDto } from 'nestjs-zod';
import { savePaymentsSchema } from '@arweqah-platform/shared';

export class SavePaymentsBody extends createZodDto(savePaymentsSchema) {}
