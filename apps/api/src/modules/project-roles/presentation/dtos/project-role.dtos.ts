/** Request DTO classes: the zod schemas of packages/shared wrapped for Nest validation (one contract for the API and the web). */
import { createZodDto } from 'nestjs-zod';
import { projectRoleKeysSchema, projectRoleNameSchema } from '@arweqah-platform/shared';

export class ProjectRoleNameBody extends createZodDto(projectRoleNameSchema) {}
export class ProjectRoleKeysBody extends createZodDto(projectRoleKeysSchema) {}
