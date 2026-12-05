import { createZodDto } from 'nestjs-zod';
import { baselineActionSchema, planProgressSchema, savePlanSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class SavePlanBody extends createZodDto(savePlanSchema) {}
export class PlanProgressBody extends createZodDto(planProgressSchema) {}
export class BaselineActionBody extends createZodDto(baselineActionSchema) {}
export class PlanItemParams extends createZodDto(z.object({ id: z.uuid(), itemId: z.uuid() })) {}
