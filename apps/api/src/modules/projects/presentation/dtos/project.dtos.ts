/** Request DTO classes: the zod schemas of packages/shared wrapped for Nest validation (one contract for the API and the web). */
import { createZodDto } from 'nestjs-zod';
import { projectsQuerySchema, upsertProjectSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class ProjectBody extends createZodDto(upsertProjectSchema) {}
export class ProjectsQueryDto extends createZodDto(projectsQuerySchema) {}
export class ProjectPeopleQuery extends createZodDto(z.object({ q: z.string().trim().max(100).optional(), limit: z.coerce.number().int().min(1).max(5000).optional() })) {}
