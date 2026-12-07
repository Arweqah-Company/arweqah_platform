import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ReportPatch, ReportSettingsView, ReportView, ReportWrite } from '../types/project-report.types';

export abstract class ProjectReportRepository {
  /** The reports of a project, newest number first. */
  abstract list(projectId: string): Promise<ReportView[]>;
  abstract find(projectId: string, id: string): Promise<ReportView | null>;
  /** Makes the next numbered draft; the number is taken under the project's row lock so two drafts never share one. */
  abstract insert(projectId: string, input: ReportWrite, tx: TransactionContext): Promise<string>;
  abstract update(id: string, patch: ReportPatch, tx: TransactionContext): Promise<void>;
  abstract remove(id: string, tx: TransactionContext): Promise<void>;
  /** The number the next report would take. */
  abstract nextNumber(projectId: string): Promise<number>;
  /** The settings of a project, or the defaults when none were saved. */
  abstract settings(projectId: string): Promise<ReportSettingsView>;
  abstract saveSettings(projectId: string, input: ReportSettingsView, tx: TransactionContext): Promise<void>;
}
