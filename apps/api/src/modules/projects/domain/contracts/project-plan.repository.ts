import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { PlanItemView, PlanItemWrite } from '../types/project-plan.types';

export interface PlanDraftView {
  items: unknown[];
  savedBy: string | null;
  savedAt: Date;
}

export abstract class ProjectPlanRepository {
  /** The plan in order. */
  abstract list(projectId: string): Promise<PlanItemView[]>;
  abstract find(projectId: string, itemId: string): Promise<PlanItemView | null>;
  /** Replaces the plan with these rows: rows with a known id are updated, the others added, and the rows not named are removed. Parents are written before their children. */
  abstract replace(projectId: string, items: PlanItemWrite[], tx: TransactionContext): Promise<void>;
  /** Copies every item's planned dates into its baseline dates. */
  abstract copyBaseline(projectId: string, tx: TransactionContext): Promise<void>;
  abstract setProgress(itemId: string, progress: number, tx: TransactionContext): Promise<void>;
  abstract draft(projectId: string): Promise<PlanDraftView | null>;
  abstract saveDraft(projectId: string, items: unknown[], actorId: string, tx: TransactionContext): Promise<void>;
  abstract deleteDraft(projectId: string, tx: TransactionContext): Promise<void>;
}
