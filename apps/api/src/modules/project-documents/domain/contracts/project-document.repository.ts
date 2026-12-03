import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ProjectDocumentView, ProjectDocumentWrite } from '../types/project-document.types';

export abstract class ProjectDocumentRepository {
  abstract list(): Promise<ProjectDocumentView[]>;
  abstract find(id: string): Promise<ProjectDocumentView | null>;
  /** True when another live type of this main section has this name (the comparison ignores case and edge spaces). */
  abstract nameTaken(mainSection: number, name: string, exceptId?: string): Promise<boolean>;
  /** Adds the type with the next number of its main section (the highest ever used + 1, so a deleted number is never reused). */
  abstract insert(data: ProjectDocumentWrite, tx: TransactionContext): Promise<string>;
  abstract update(id: string, data: Omit<ProjectDocumentWrite, 'mainSection'>, tx: TransactionContext): Promise<void>;
  abstract softDelete(id: string, tx: TransactionContext): Promise<void>;
  abstract count(): Promise<number>;
}
