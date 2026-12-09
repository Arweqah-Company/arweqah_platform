import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ExtraItemWrite } from '../types/project-stage.types';

export interface ExtraItemView extends ExtraItemWrite {
  id: string;
  projectId: string;
}

/** Who marked which item of which project. */
export interface StageMark {
  projectId: string;
  itemId: string;
  actorId: string;
}

export abstract class ProjectStageRepository {
  abstract ticked(projectId: string): Promise<Set<string>>;
  abstract skips(projectId: string): Promise<Map<string, string | null>>;
  abstract extras(projectId: string): Promise<ExtraItemView[]>;
  abstract findExtra(projectId: string, itemId: string): Promise<ExtraItemView | null>;
  abstract tick(mark: StageMark, tx: TransactionContext): Promise<void>;
  abstract untick(projectId: string, itemId: string, tx: TransactionContext): Promise<void>;
  abstract skip(mark: StageMark & { reason: string | null }, tx: TransactionContext): Promise<void>;
  abstract unskip(projectId: string, itemId: string, tx: TransactionContext): Promise<void>;
  abstract addExtra(projectId: string, data: ExtraItemWrite, tx: TransactionContext): Promise<string>;
  abstract updateExtra(itemId: string, data: ExtraItemWrite, tx: TransactionContext): Promise<void>;
  /** Removes the extra and its ticks and skips. */
  abstract removeExtra(projectId: string, itemId: string, tx: TransactionContext): Promise<void>;
}
