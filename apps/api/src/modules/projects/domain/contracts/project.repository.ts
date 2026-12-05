import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ProjectFilter, ProjectView, ProjectWrite } from '../types/project.types';

export abstract class ProjectRepository {
  abstract list(filter: ProjectFilter): Promise<ProjectView[]>;
  abstract find(id: string): Promise<ProjectView | null>;
  /** True when another project has this Zoho code. */
  abstract codeTaken(code: string, exceptId?: string): Promise<boolean>;
  abstract insert(data: ProjectWrite, tx: TransactionContext): Promise<string>;
  abstract update(id: string, data: ProjectWrite, tx: TransactionContext): Promise<void>;
  abstract setPlanState(id: string, data: { baselineState?: string; dataDate?: string | null }, tx: TransactionContext): Promise<void>;
  abstract setPlanDateMode(id: string, mode: 'manual' | 'auto', tx: TransactionContext): Promise<void>;
  abstract setSettings(id: string, data: { planLastLevel: number; hiddenSections: string[] }, tx: TransactionContext): Promise<void>;
  abstract setStage(id: string, stage: number, tx: TransactionContext): Promise<void>;
  abstract softDelete(id: string, tx: TransactionContext): Promise<void>;
  abstract byClients(clientIds: string[]): Promise<ProjectView[]>;
  abstract byPortfolios(portfolioIds: string[]): Promise<ProjectView[]>;
}
