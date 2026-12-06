import { createZodDto } from 'nestjs-zod';
import { sendChangeEmailSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class SendChangeEmailBody extends createZodDto(sendChangeEmailSchema) {}
export class ChangeEmailParams extends createZodDto(z.object({ id: z.uuid(), changeId: z.uuid() })) {}
export class ChangeEmailRetryParams extends createZodDto(z.object({ id: z.uuid(), changeId: z.uuid(), emailId: z.uuid() })) {}
