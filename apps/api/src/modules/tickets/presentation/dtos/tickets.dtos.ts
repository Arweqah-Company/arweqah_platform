import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import {
  archiveClosedSchema,
  ticketArchiveSettingsSchema,
  createTicketSchema,
  linkedTaskSchema,
  reassignTicketSchema,
  chooseHandlerSchema,
  editTicketReplySchema,
  reactionInputSchema,
  ticketActionSchema,
  ticketConfirmCloseSchema,
  ticketDeskSettingsSchema,
  ticketFiguresQuerySchema,
  ticketFiguresReportQuerySchema,
  ticketMentionablesQuerySchema,
  ticketReplySchema,
  ticketTypeInputSchema,
  ticketsQuerySchema,
} from '@arweqah-platform/shared';

export class CreateTicketBody extends createZodDto(createTicketSchema) {}
export class TicketReplyBody extends createZodDto(ticketReplySchema) {}
export class EditTicketReplyBody extends createZodDto(editTicketReplySchema) {}
export class ReactionBody extends createZodDto(reactionInputSchema) {}
export class MentionablesQueryDto extends createZodDto(ticketMentionablesQuerySchema) {}
export class TicketActionBody extends createZodDto(ticketActionSchema) {}
export class TicketConfirmCloseBody extends createZodDto(ticketConfirmCloseSchema) {}
export class TicketsQueryDto extends createZodDto(ticketsQuerySchema) {}
export class ArchiveClosedBody extends createZodDto(archiveClosedSchema) {}
export class TicketArchiveSettingsBody extends createZodDto(ticketArchiveSettingsSchema) {}
export class DeskSettingsBody extends createZodDto(ticketDeskSettingsSchema) {}
export class TicketTypeBody extends createZodDto(ticketTypeInputSchema) {}
export class FiguresQueryDto extends createZodDto(ticketFiguresQuerySchema) {}
export class FiguresReportQueryDto extends createZodDto(ticketFiguresReportQuerySchema) {}

export class DeskParam extends createZodDto(z.strictObject({ deskId: z.uuid() })) {}
export class TypeParam extends createZodDto(z.strictObject({ deskId: z.uuid(), typeId: z.uuid() })) {}
export class EventParam extends createZodDto(z.strictObject({ id: z.uuid(), eventId: z.uuid() })) {}
export class AttachmentParam extends createZodDto(z.strictObject({ id: z.uuid(), fileId: z.uuid() })) {}
export class AssigneeSearchDto extends createZodDto(z.strictObject({ q: z.string().trim().max(100).optional() })) {}

export class ReassignTicketBody extends createZodDto(reassignTicketSchema) {}
export class ChooseHandlerBody extends createZodDto(chooseHandlerSchema) {}
export class LinkedTaskBody extends createZodDto(linkedTaskSchema) {}
