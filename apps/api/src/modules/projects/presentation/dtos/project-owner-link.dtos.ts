import { createZodDto } from 'nestjs-zod';
import { ownerLinkSettingsSchema, ownerSharesSchema } from '@arweqah-platform/shared';

export class OwnerLinkSettingsBody extends createZodDto(ownerLinkSettingsSchema) {}
export class OwnerSharesBody extends createZodDto(ownerSharesSchema) {}
