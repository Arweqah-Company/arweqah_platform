import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { DraftRevisionView, PaymentStepView, PaymentStepWrite } from '../types/project-payment-path.types';

export abstract class ProjectPaymentStepRepository {
  /** The steps done on each of the payments, by payment id. */
  abstract byPayments(paymentIds: string[]): Promise<Map<string, PaymentStepView[]>>;
  /** Holds a lock on one payment's path until the transaction ends, so two people acting on it are taken one after the other. */
  abstract lock(paymentId: string, tx: TransactionContext): Promise<void>;
  abstract add(paymentId: string, rows: PaymentStepWrite[], tx: TransactionContext): Promise<void>;
  abstract remove(paymentId: string, stepKeys: string[], tx: TransactionContext): Promise<void>;
  abstract addRevision(paymentId: string, data: { reason: string; requestedBy: string }, tx: TransactionContext): Promise<void>;
  abstract revisions(paymentId: string): Promise<DraftRevisionView[]>;
}
