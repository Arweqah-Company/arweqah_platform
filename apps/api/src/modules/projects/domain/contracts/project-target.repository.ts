import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { TargetMeasurementView, TargetPatch, TargetView, TargetWorkUpdateView, TargetWorkView, TargetWorkWrite, TargetWrite } from '../types/project-target.types';

export abstract class ProjectTargetRepository {
  /** Every target of a project, main ones first then oldest first. */
  abstract list(projectId: string): Promise<TargetView[]>;
  abstract find(projectId: string, id: string): Promise<TargetView | null>;
  abstract insert(projectId: string, input: TargetWrite, tx: TransactionContext): Promise<string>;
  abstract update(id: string, patch: TargetPatch, tx: TransactionContext): Promise<void>;
  /** Deletes the target; its works, their updates and its measurements go with it. */
  abstract remove(id: string, tx: TransactionContext): Promise<void>;

  /** The works of these targets, oldest first. */
  abstract worksOf(targetIds: string[]): Promise<TargetWorkView[]>;
  /** A work of a project (through its target), or null. */
  abstract findWork(projectId: string, workId: string): Promise<TargetWorkView | null>;
  abstract insertWork(targetId: string, input: TargetWorkWrite, tx: TransactionContext): Promise<string>;
  abstract updateWork(id: string, patch: Partial<TargetWorkWrite & { achieved: number }>, tx: TransactionContext): Promise<void>;
  abstract removeWork(id: string, tx: TransactionContext): Promise<void>;
  abstract addWorkUpdate(entry: Omit<TargetWorkUpdateView, 'id' | 'at'>, tx: TransactionContext): Promise<void>;
  abstract workUpdates(workId: string): Promise<TargetWorkUpdateView[]>;

  /** The measurements of these targets in entry order. */
  abstract measurementsOf(targetIds: string[]): Promise<TargetMeasurementView[]>;
  abstract findMeasurement(projectId: string, id: string): Promise<TargetMeasurementView | null>;
  abstract insertMeasurement(entry: Omit<TargetMeasurementView, 'id'>, tx: TransactionContext): Promise<string>;
  abstract removeMeasurement(id: string, tx: TransactionContext): Promise<void>;
}
