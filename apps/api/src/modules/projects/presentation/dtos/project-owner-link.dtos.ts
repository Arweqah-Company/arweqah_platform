import { createZodDto } from 'nestjs-zod';
import { ownerLinkSettingsSchema, ownerSharesSchema, sendOwnerInvitationSchema } from '@arweqah-platform/shared';

export class OwnerLinkSettingsBody extends createZodDto(ownerLinkSettingsSchema) {}
export class OwnerSharesBody extends createZodDto(ownerSharesSchema) {}
export class SendOwnerInvitationBody extends createZodDto(sendOwnerInvitationSchema) {}
