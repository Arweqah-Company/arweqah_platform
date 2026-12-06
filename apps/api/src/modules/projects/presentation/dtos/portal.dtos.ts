import { createZodDto } from 'nestjs-zod';
import { portalLoginSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class PortalLoginBody extends createZodDto(portalLoginSchema) {}
export class PortalTokenParam extends createZodDto(z.strictObject({ token: z.string().min(20).max(100) })) {}
export class PortalRequestParams extends createZodDto(z.strictObject({ token: z.string().min(20).max(100), id: z.uuid() })) {}
export class PortalRequestFileParams extends createZodDto(z.strictObject({ token: z.string().min(20).max(100), id: z.uuid(), entryId: z.uuid() })) {}
export class PortalEntryParams extends createZodDto(z.strictObject({ token: z.string().min(20).max(100), entryId: z.uuid() })) {}
