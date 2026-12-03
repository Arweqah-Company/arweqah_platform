import type { InvoiceSettingsDto } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';

export abstract class ProjectInvoiceSettingsRepository {
  abstract find(projectId: string): Promise<InvoiceSettingsDto | null>;
  abstract save(projectId: string, data: InvoiceSettingsDto, tx: TransactionContext): Promise<void>;
}
