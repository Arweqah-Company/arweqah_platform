import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { chatPeopleQuerySchema, chatRefSchema, createChatMessageSchema, editChatMessageSchema, shareChatMessageSchema } from '@arweqah-platform/shared';

export class ChatParams extends createZodDto(z.strictObject({ id: z.uuid(), ref: chatRefSchema })) {}
export class ChatMessageParams extends createZodDto(z.strictObject({ id: z.uuid(), ref: chatRefSchema, messageId: z.uuid() })) {}
export class ChatFileParams extends createZodDto(z.strictObject({ id: z.uuid(), ref: chatRefSchema, messageId: z.uuid(), entryId: z.uuid() })) {}
export class ChatMessageBody extends createZodDto(createChatMessageSchema) {}
export class ChatEditBody extends createZodDto(editChatMessageSchema) {}
export class ChatShareBody extends createZodDto(shareChatMessageSchema) {}
export class ChatPeopleQuery extends createZodDto(chatPeopleQuerySchema) {}
