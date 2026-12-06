import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { RequestActionWrite, RequestNotices, RequestNoticeTarget, RequestPatch, RequestView, RequestWrite } from '../types/project-request.types';

export abstract class ProjectRequestRepository {
  /** The live requests of a project, oldest number first, each with its action log and files. */
  abstract list(projectId: string): Promise<RequestView[]>;
  abstract find(projectId: string, id: string): Promise<RequestView | null>;
  /** Adds a request with the next number of the project (numbers never repeat, even after a delete); returns its id. */
  abstract insert(projectId: string, data: RequestWrite, tx: TransactionContext): Promise<string>;
  abstract update(id: string, patch: RequestPatch, tx: TransactionContext): Promise<void>;
  /** Changes the request only if it is still at `step` and not cancelled (two answers at once: the second finds it moved); false when it was not. */
  abstract updateIfAtStep(id: string, step: number, patch: RequestPatch, tx: TransactionContext): Promise<boolean>;
  abstract addAction(requestId: string, action: RequestActionWrite, tx: TransactionContext): Promise<void>;
  abstract addFile(requestId: string, file: { fileId: string; name: string; addedBy: string }, tx: TransactionContext): Promise<void>;
  /** The stored file id of a request's file (null when the request has no such file). */
  abstract fileOf(requestId: string, entryId: string): Promise<string | null>;
  /** The requests not cancelled or deleted, due on or before `until`, that still have a notice to send (the caller drops the closed ones by their flow). */
  abstract dueForNotices(until: Date): Promise<RequestNoticeTarget[]>;
  /** Marks one notice of a request as sent now. */
  abstract markNotice(id: string, notice: keyof RequestNotices): Promise<void>;
  abstract softDelete(id: string, actorId: string, tx: TransactionContext): Promise<void>;
}
