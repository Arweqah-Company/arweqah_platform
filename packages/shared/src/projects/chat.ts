import { z } from 'zod';
import { mentionedIn } from '../tasks/comments';

export const MAX_CHAT_TEXT = 4000;
/** A thread is the project's own conversation (`project`) or the conversation of one item of the records tab (its id). */
export const CHAT_PROJECT_REF = 'project';
export const chatRefSchema = z.union([z.literal(CHAT_PROJECT_REF), z.uuid()]);

/** A message: text and/or files (at most five), optionally a reply; «visible to the client» is off unless the sender holds the share key. */
export const createChatMessageSchema = z
  .strictObject({
    body: z.string().trim().max(MAX_CHAT_TEXT).nullish().transform((v) => v ?? ''),
    parentId: z.uuid().nullish().transform((v) => v ?? null),
    fileIds: z.array(z.uuid()).max(5).default([]),
    sharedWithOwner: z.boolean().default(false),
  })
  .refine((v) => v.body.length > 0 || v.fileIds.length > 0, { message: 'A message needs a text or a file', path: ['body'] });
export type CreateChatMessageInput = z.infer<typeof createChatMessageSchema>;

export const editChatMessageSchema = z.strictObject({ body: z.string().trim().min(1).max(MAX_CHAT_TEXT) });
export const shareChatMessageSchema = z.strictObject({ shared: z.boolean() });
export const chatPeopleQuerySchema = z.strictObject({ search: z.string().trim().max(100).optional() });

/** The user ids a message mentions (the stored text has `{{mention:<id>}}`). */
export const chatMentions = (body: string): string[] => mentionedIn(body);

export interface ChatPersonDto {
  id: string;
  name: string;
}

/** One line of the inbox: the project's conversation, or the conversation of an item of the records tab. */
export interface ChatThreadRowDto {
  /** `project`, or the id of the record. */
  ref: string;
  kind: 'project' | 'record';
  title: string;
  /** The kind of the record (`risk`, `dec`…); null for the project's own. */
  recordType: string | null;
  lastBody: string | null;
  lastAt: string | null;
  lastAuthor: string | null;
  unread: number;
  /** Unread messages that mention the caller. */
  mentions: number;
}

export interface ChatThreadsDto {
  rows: ChatThreadRowDto[];
  unreadTotal: number;
  mentionsTotal: number;
}

export interface ChatFileDto {
  id: string;
  name: string;
  size: number | null;
  contentType: string | null;
}

export interface ChatMessageDto {
  id: string;
  parentId: string | null;
  author: { userId: string; nameAr: string; nameEn: string } | null;
  /** `owner` for an answer a person of the owner party wrote in its portal; then `ownerName` is who. */
  side: 'team' | 'owner';
  ownerName: string | null;
  /** The text as stored: a mention is `{{mention:<id>}}`, shown with the names in `people`. */
  body: string;
  people: ChatPersonDto[];
  files: ChatFileDto[];
  edited: boolean;
  deleted: boolean;
  createdAt: string;
  sharedWithOwner: boolean;
  mine: boolean;
}

export interface ChatThreadDto {
  thread: ChatThreadRowDto;
  messages: ChatMessageDto[];
  /** When the caller last read this thread (null = never): the screen draws «new messages» after it. */
  readAt: string | null;
}
