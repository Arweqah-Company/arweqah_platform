import { createZodDto } from 'nestjs-zod';
import { completeStepSchema, PAYMENT_STEP_IDS, reviseDraftSchema, setStageSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class CompleteStepBody extends createZodDto(completeStepSchema) {}
export class ReviseDraftBody extends createZodDto(reviseDraftSchema) {}
export class SetStageBody extends createZodDto(setStageSchema) {}
export class PaymentParams extends createZodDto(z.object({ id: z.uuid(), paymentId: z.uuid() })) {}
export class PaymentStepParams extends createZodDto(z.object({ id: z.uuid(), paymentId: z.uuid(), step: z.enum(PAYMENT_STEP_IDS as [string, ...string[]]) })) {}
export class PaymentDocumentParams extends createZodDto(z.object({ id: z.uuid(), paymentId: z.uuid(), kind: z.enum(['draft', 'invoice']) })) {}
