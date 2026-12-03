import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { StageItemView, StageItemWrite } from '../types/stage-list.types';

export abstract class StageListRepository {
  abstract list(): Promise<StageItemView[]>;
  abstract find(id: string): Promise<StageItemView | null>;
  /** True when another live item of this stage has this name (the comparison ignores case and edge spaces). */
  abstract nameTaken(stage: number, name: string, exceptId?: string): Promise<boolean>;
  /** Adds the item at the end of its stage. */
  abstract insert(data: StageItemWrite, tx: TransactionContext): Promise<string>;
  abstract update(id: string, data: StageItemWrite, tx: TransactionContext): Promise<void>;
  abstract softDelete(id: string, tx: TransactionContext): Promise<void>;
  abstract count(): Promise<number>;
}
