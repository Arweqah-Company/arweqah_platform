import { createZodDto } from 'nestjs-zod';
import { createRequestMessageSchema, likeRequestMessageSchema, updateRequestMessageSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class CreateMessageBody extends createZodDto(createRequestMessageSchema) {}
export class UpdateMessageBody extends createZodDto(updateRequestMessageSchema) {}
export class LikeMessageBody extends createZodDto(likeRequestMessageSchema) {}
export class MessagesParams extends createZodDto(z.object({ id: z.uuid(), requestId: z.uuid() })) {}
export class MessageParams extends createZodDto(z.object({ id: z.uuid(), requestId: z.uuid(), messageId: z.uuid() })) {}
export class MessageFileParams extends createZodDto(z.object({ id: z.uuid(), requestId: z.uuid(), messageId: z.uuid(), entryId: z.uuid() })) {}
