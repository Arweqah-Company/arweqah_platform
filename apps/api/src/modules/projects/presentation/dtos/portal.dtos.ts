import { createZodDto } from 'nestjs-zod';
import { portalChatReplySchema, portalCreateRequestSchema, portalDecisionReplySchema, portalLoginSchema, portalMessageSchema, portalReasonSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class PortalLoginBody extends createZodDto(portalLoginSchema) {}
export class PortalTokenParam extends createZodDto(z.strictObject({ token: z.string().min(20).max(100) })) {}
export class PortalRequestParams extends createZodDto(z.strictObject({ token: z.string().min(20).max(100), id: z.uuid() })) {}
export class PortalRequestFileParams extends createZodDto(z.strictObject({ token: z.string().min(20).max(100), id: z.uuid(), entryId: z.uuid() })) {}
export class PortalMessageFileParams extends createZodDto(z.strictObject({ token: z.string().min(20).max(100), id: z.uuid(), messageId: z.uuid(), entryId: z.uuid() })) {}
export class PreviewMessageFileParams extends createZodDto(z.strictObject({ id: z.uuid(), requestId: z.uuid(), messageId: z.uuid(), entryId: z.uuid() })) {}
export class PortalEntryParams extends createZodDto(z.strictObject({ token: z.string().min(20).max(100), entryId: z.uuid() })) {}
export class PortalReportFileParams extends createZodDto(z.strictObject({ token: z.string().min(20).max(100), rid: z.uuid(), fileId: z.uuid() })) {}
export class PortalReasonBody extends createZodDto(portalReasonSchema) {}
export class PortalDecisionReplyBody extends createZodDto(portalDecisionReplySchema) {}
export class PortalMessageBody extends createZodDto(portalMessageSchema) {}
export class PortalChatReplyBody extends createZodDto(portalChatReplySchema) {}
export class PortalCreateRequestBody extends createZodDto(portalCreateRequestSchema) {}
export class PortalChangeParams extends createZodDto(z.strictObject({ token: z.string().min(20).max(100), id: z.uuid() })) {}
export class PreviewAsQuery extends createZodDto(z.strictObject({ as: z.uuid().optional() })) {}
export class PreviewRequestParams extends createZodDto(z.strictObject({ id: z.uuid(), requestId: z.uuid() })) {}
export class PreviewEntryParams extends createZodDto(z.strictObject({ id: z.uuid(), entryId: z.uuid() })) {}
export class PreviewRequestFileParams extends createZodDto(z.strictObject({ id: z.uuid(), requestId: z.uuid(), entryId: z.uuid() })) {}
