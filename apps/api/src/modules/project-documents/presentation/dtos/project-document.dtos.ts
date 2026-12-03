/** Request DTO classes: the zod schemas of packages/shared wrapped for Nest validation (one contract for the API and the web). */
import { createZodDto } from 'nestjs-zod';
import { createProjectDocumentSchema, updateProjectDocumentSchema } from '@arweqah-platform/shared';

export class CreateProjectDocumentBody extends createZodDto(createProjectDocumentSchema) {}
export class UpdateProjectDocumentBody extends createZodDto(updateProjectDocumentSchema) {}
