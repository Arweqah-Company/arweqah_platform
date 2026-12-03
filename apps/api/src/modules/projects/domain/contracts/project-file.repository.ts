import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { FileEntryView, FileEntryWrite } from '../types/project-file.types';

export interface DeletedFileRow {
  id: string;
  name: string;
  deletedBy: string | null;
  deletedAt: Date;
}

export abstract class ProjectFileRepository {
  abstract list(projectId: string): Promise<FileEntryView[]>;
  abstract find(projectId: string, id: string): Promise<FileEntryView | null>;
  /** The document types that have at least one live entry. */
  abstract codesWithEntries(projectId: string): Promise<Set<string>>;
  abstract insert(projectId: string, data: FileEntryWrite, tx: TransactionContext): Promise<string>;
  /** The documents whose «required» was changed for this project (code → required). */
  abstract requiredOverrides(projectId: string): Promise<Map<string, boolean>>;
  abstract setRequired(projectId: string, docCode: string, required: boolean, tx: TransactionContext): Promise<void>;
  abstract softDelete(id: string, actorId: string, tx: TransactionContext): Promise<void>;
  abstract deleted(projectId: string): Promise<DeletedFileRow[]>;
  abstract findDeleted(projectId: string, id: string): Promise<DeletedFileRow | null>;
  abstract restore(id: string, tx: TransactionContext): Promise<void>;
}
