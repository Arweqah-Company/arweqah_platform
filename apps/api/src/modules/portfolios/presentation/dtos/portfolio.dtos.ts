/** Request DTO classes: the zod schemas of packages/shared wrapped for Nest validation (one contract for the API and the web). */
import { createZodDto } from 'nestjs-zod';
import { addPortfolioManagerSchema, designatePortfolioSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class DesignatePortfolioBody extends createZodDto(designatePortfolioSchema) {}
export class AddPortfolioManagerBody extends createZodDto(addPortfolioManagerSchema) {}
export class PortfolioPeopleQuery extends createZodDto(z.object({ q: z.string().trim().max(100).optional() })) {}
export class ManagerParam extends createZodDto(z.object({ id: z.uuid(), userId: z.uuid() })) {}
