import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ClientView, ClientWrite } from '../types/client.types';

export abstract class ClientRepository {
  abstract list(): Promise<ClientView[]>;
  abstract find(id: string): Promise<ClientView | null>;
  /** True when another client already has this name (the comparison ignores case and spaces at the ends). */
  abstract nameTaken(name: string, exceptId?: string): Promise<boolean>;
  abstract insert(data: ClientWrite, tx: TransactionContext): Promise<string>;
  abstract update(id: string, data: ClientWrite, tx: TransactionContext): Promise<void>;
  abstract softDelete(id: string, tx: TransactionContext): Promise<void>;
}
