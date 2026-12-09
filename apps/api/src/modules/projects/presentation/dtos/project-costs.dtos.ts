import { createZodDto } from 'nestjs-zod';
import { COST_LEVELS, addBudgetLinesSchema, updateBudgetLineSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class AddBudgetLinesBody extends createZodDto(addBudgetLinesSchema) {}
export class UpdateBudgetLineBody extends createZodDto(updateBudgetLineSchema) {}
export class BudgetLineParams extends createZodDto(z.object({ id: z.uuid(), lineId: z.uuid() })) {}
export class CostStatsQuery extends createZodDto(z.object({ level: z.enum(COST_LEVELS).default('item') })) {}
