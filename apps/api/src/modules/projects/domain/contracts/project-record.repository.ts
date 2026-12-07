import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { RecordFilter, RecordPatch, RecordView, RecordWrite } from '../types/project-record.types';

export abstract class ProjectRecordRepository {
  /** The records of a project matching the filter, newest first by the day they were recorded. */
  abstract list(projectId: string, filter: RecordFilter): Promise<RecordView[]>;
  abstract find(projectId: string, id: string): Promise<RecordView | null>;
  abstract insert(projectId: string, input: RecordWrite, tx: TransactionContext): Promise<string>;
  abstract update(id: string, patch: RecordPatch, tx: TransactionContext): Promise<void>;
  abstract remove(id: string, tx: TransactionContext): Promise<void>;
}
