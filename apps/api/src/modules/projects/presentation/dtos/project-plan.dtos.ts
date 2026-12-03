import { createZodDto } from 'nestjs-zod';
import { planProgressSchema, savePlanSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class SavePlanBody extends createZodDto(savePlanSchema) {}
export class PlanProgressBody extends createZodDto(planProgressSchema) {}
export class PlanItemParams extends createZodDto(z.object({ id: z.uuid(), itemId: z.uuid() })) {}
