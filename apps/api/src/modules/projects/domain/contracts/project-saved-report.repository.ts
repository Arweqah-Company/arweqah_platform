import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { SavedReportView, SavedReportWrite } from '../types/project-saved-report.types';

export abstract class ProjectSavedReportRepository {
  /** Every saved report of a project, by name (the service keeps the ones the caller may see). */
  abstract list(projectId: string): Promise<SavedReportView[]>;
  abstract find(projectId: string, id: string): Promise<SavedReportView | null>;
  /** True when another saved report of the project already has this name (case and spaces around it ignored). */
  abstract nameTaken(projectId: string, name: string, exceptId: string | null): Promise<boolean>;
  abstract insert(projectId: string, input: SavedReportWrite, createdBy: string, tx: TransactionContext): Promise<string>;
  abstract update(id: string, input: SavedReportWrite, tx: TransactionContext): Promise<void>;
  abstract remove(id: string, tx: TransactionContext): Promise<void>;
}
