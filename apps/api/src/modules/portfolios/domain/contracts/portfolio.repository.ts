import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ExtraManagerView, PortfolioView } from '../types/portfolio.types';

export abstract class PortfolioRepository {
  abstract list(): Promise<PortfolioView[]>;
  abstract find(id: string): Promise<PortfolioView | null>;
  abstract findByNode(orgNodeId: string): Promise<PortfolioView | null>;
  abstract insert(orgNodeId: string, tx: TransactionContext): Promise<string>;
  abstract softDelete(id: string, tx: TransactionContext): Promise<void>;
  abstract managersOf(portfolioIds: string[]): Promise<ExtraManagerView[]>;
  abstract addManager(data: ExtraManagerView, tx: TransactionContext): Promise<void>;
  /** True when a row was removed. */
  abstract removeManager(portfolioId: string, userId: string, tx: TransactionContext): Promise<boolean>;
}
