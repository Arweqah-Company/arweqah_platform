import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { PaymentView, PaymentWrite } from '../types/project-payment.types';

export abstract class ProjectPaymentRepository {
  /** The payments of a project in their order, each with the deliverables it is tied to. */
  abstract list(projectId: string): Promise<PaymentView[]>;
  /** Makes the project's payments exactly `rows`, in that order: the ones not listed are deleted, the ones with an `id` are changed, the rest are added. */
  abstract replace(projectId: string, rows: PaymentWrite[], tx: TransactionContext): Promise<void>;
}
