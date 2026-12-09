import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ChatMessageView, ChatMessageWrite, SharedChatView, SharedParentView, ThreadSummaryView, ThreadView } from '../types/project-thread.types';

export abstract class ProjectThreadRepository {
  /** The thread of the project (`recordId` null) or of one of its records; null before its first message. */
  abstract find(projectId: string, recordId: string | null): Promise<ThreadView | null>;
  /** The thread, made now if it was not there (two writers at once get the same one). */
  abstract ensure(projectId: string, recordId: string | null, tx: TransactionContext): Promise<string>;
  /** The inbox figures of every thread of the project for one reader: last message, unread, unread mentions. */
  abstract summaries(projectId: string, userId: string): Promise<ThreadSummaryView[]>;
  /** When the reader last read the thread (null = never). */
  abstract readAt(threadId: string, userId: string): Promise<Date | null>;
  abstract messages(threadId: string): Promise<ChatMessageView[]>;
  abstract message(threadId: string, id: string): Promise<ChatMessageView | null>;
  abstract insert(data: ChatMessageWrite, files: { fileId: string; name: string }[], mentions: string[], tx: TransactionContext): Promise<string>;
  /** Changes the text and the mentions (the mark, files and place stay). */
  abstract edit(id: string, body: string, mentions: string[], tx: TransactionContext): Promise<void>;
  /** Keeps the row (it may have replies) and removes its text, files and mentions. */
  abstract markDeleted(id: string, tx: TransactionContext): Promise<void>;
  abstract setShared(id: string, shared: boolean, tx: TransactionContext): Promise<void>;
  abstract markRead(threadId: string, userId: string, tx: TransactionContext): Promise<void>;
  abstract markAllRead(projectId: string, userId: string, tx: TransactionContext): Promise<void>;
  abstract fileOf(messageId: string, entryId: string): Promise<string | null>;
  /** The messages marked «visible to the client», oldest first, not deleted. */
  abstract shared(projectId: string): Promise<SharedChatView[]>;
  /** A message of the project that is marked «visible to the client» and not deleted, or null. */
  abstract sharedParent(projectId: string, messageId: string): Promise<SharedParentView | null>;
}
