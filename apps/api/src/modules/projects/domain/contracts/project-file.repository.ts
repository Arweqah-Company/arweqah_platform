import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { FileEntryView, FileEntryWrite } from '../types/project-file.types';

export abstract class ProjectFileRepository {
  abstract list(projectId: string): Promise<FileEntryView[]>;
  abstract find(projectId: string, id: string): Promise<FileEntryView | null>;
  /** The document types that have at least one live entry. */
  abstract codesWithEntries(projectId: string): Promise<Set<string>>;
  abstract insert(projectId: string, data: FileEntryWrite, tx: TransactionContext): Promise<string>;
  abstract softDelete(id: string, tx: TransactionContext): Promise<void>;
}
