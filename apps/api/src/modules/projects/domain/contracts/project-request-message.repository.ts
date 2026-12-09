import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { MessageView, MessageWrite } from '../types/project-request-message.types';

export abstract class ProjectRequestMessageRepository {
  /** The messages of a request, oldest first, each with its files and the people who liked it. */
  abstract list(requestId: string): Promise<MessageView[]>;
  /** The time of the newest message the team wrote in each of these requests (requests with none are left out). */
  abstract lastTeamMessageAt(requestIds: string[]): Promise<Map<string, Date>>;
  /** The newest message of each of these requests (deleted ones left out); requests with none are left out. */
  abstract lastOf(requestIds: string[]): Promise<Map<string, MessageView>>;
  abstract find(requestId: string, id: string): Promise<MessageView | null>;
  abstract insert(data: MessageWrite, files: { fileId: string; name: string }[], tx: TransactionContext): Promise<string>;
  abstract edit(id: string, body: string, tx: TransactionContext): Promise<void>;
  /** Keeps the row (it may have replies) and removes its text and files. */
  abstract markDeleted(id: string, tx: TransactionContext): Promise<void>;
  abstract setLike(id: string, userId: string, liked: boolean, tx: TransactionContext): Promise<void>;
  /** The stored file id of one file of a message (null when the message has no such file). */
  abstract fileOf(messageId: string, entryId: string): Promise<string | null>;
}
