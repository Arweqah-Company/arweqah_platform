import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { InvoiceSettingsDto, InvoiceStageId } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectInvoiceSettingsRepository } from '../../domain/contracts/project-invoice-settings.repository';
import { ProjectInvoiceSettings } from '../../domain/entities/project-invoice-settings.entity';

@Injectable()
export class TypeOrmProjectInvoiceSettingsRepository extends ProjectInvoiceSettingsRepository {
  constructor(@InjectRepository(ProjectInvoiceSettings) private readonly repo: Repository<ProjectInvoiceSettings>) {
    super();
  }

  async find(projectId: string): Promise<InvoiceSettingsDto | null> {
    const row = await this.repo.findOneBy({ projectId });
    return row ? { stageOrder: row.stageOrder as InvoiceStageId[], effectiveFrom: row.effectiveFrom, issueDays: row.issueDays, certAlertDays: row.certAlertDays } : null;
  }

  async save(projectId: string, data: InvoiceSettingsDto, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectInvoiceSettings).upsert({ projectId, ...data }, ['projectId']);
  }
}
