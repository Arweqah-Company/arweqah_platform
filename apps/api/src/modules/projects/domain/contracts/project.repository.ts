import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ProjectFilter, ProjectView, ProjectWrite } from '../types/project.types';

/** What a change of the plan's state may set: the baseline state with the day it was approved and the reason it was reopened, and the data date. */
export interface PlanStateChange {
  baselineState?: string;
  baselineAt?: string | null;
  baselineReason?: string | null;
  dataDate?: string | null;
}

export abstract class ProjectRepository {
  abstract list(filter: ProjectFilter): Promise<ProjectView[]>;
  abstract find(id: string): Promise<ProjectView | null>;
  /** True when another project has this Zoho code. */
  abstract codeTaken(code: string, exceptId?: string): Promise<boolean>;
  abstract insert(data: ProjectWrite, tx: TransactionContext): Promise<string>;
  abstract update(id: string, data: ProjectWrite, tx: TransactionContext): Promise<void>;
  abstract setPlanState(id: string, data: PlanStateChange, tx: TransactionContext): Promise<void>;
  abstract setStartDate(id: string, startDate: string, tx: TransactionContext): Promise<void>;
  abstract setPlanToneNames(id: string, names: Record<string, string>, tx: TransactionContext): Promise<void>;
  abstract setPlanCalendar(id: string, calendar: ProjectView['planCalendar'], tx: TransactionContext): Promise<void>;
  abstract setPlanDateMode(id: string, mode: 'manual' | 'auto', tx: TransactionContext): Promise<void>;
  abstract setSettings(id: string, data: { planLastLevel: number; hiddenSections: string[] }, tx: TransactionContext): Promise<void>;
  abstract setAbout(id: string, about: string | null, tx: TransactionContext): Promise<void>;
  abstract setStage(id: string, stage: number, tx: TransactionContext): Promise<void>;
  abstract softDelete(id: string, tx: TransactionContext): Promise<void>;
  abstract byClients(clientIds: string[]): Promise<ProjectView[]>;
  abstract byPortfolios(portfolioIds: string[]): Promise<ProjectView[]>;
}
