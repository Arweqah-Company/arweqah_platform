import { createZodDto, ZodValidationPipe } from 'nestjs-zod';
import { closeRiskSchema, recordInputSchema, recordListQuerySchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class RecordListQueryDto extends createZodDto(recordListQuerySchema) {}
/** The input is a union of kinds, so it is validated by a pipe on the schema (a DTO class cannot extend a union). */
export const recordBodyPipe = new ZodValidationPipe(recordInputSchema);
export class CloseRiskBody extends createZodDto(closeRiskSchema) {}
export class RecordParams extends createZodDto(z.object({ id: z.uuid(), rid: z.uuid() })) {}
export class ActionParams extends createZodDto(z.object({ id: z.uuid(), rid: z.uuid(), index: z.coerce.number().int().min(0).max(29) })) {}
