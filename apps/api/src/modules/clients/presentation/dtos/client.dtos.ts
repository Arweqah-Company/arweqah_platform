/** Request DTO classes: the zod schemas of packages/shared wrapped for Nest validation (one contract for the API and the web). */
import { createZodDto } from 'nestjs-zod';
import { upsertClientSchema } from '@arweqah-platform/shared';

export class ClientBody extends createZodDto(upsertClientSchema) {}
