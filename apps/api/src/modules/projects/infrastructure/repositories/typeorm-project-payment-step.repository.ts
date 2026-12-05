import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectPaymentStepRepository } from '../../domain/contracts/project-payment-step.repository';
import { ProjectPaymentDraftRevision, ProjectPaymentStep } from '../../domain/entities/project-payment.entities';
import type { DraftRevisionView, PaymentStepView, PaymentStepWrite } from '../../domain/types/project-payment-path.types';

@Injectable()
export class TypeOrmProjectPaymentStepRepository extends ProjectPaymentStepRepository {
  constructor(
    @InjectRepository(ProjectPaymentStep) private readonly repo: Repository<ProjectPaymentStep>,
    @InjectRepository(ProjectPaymentDraftRevision) private readonly revs: Repository<ProjectPaymentDraftRevision>,
  ) {
    super();
  }

  async byPayments(paymentIds: string[]): Promise<Map<string, PaymentStepView[]>> {
    const out = new Map<string, PaymentStepView[]>();
    if (paymentIds.length === 0) return out;
    for (const row of await this.repo.find({ where: { paymentId: In(paymentIds) }, order: { doneAt: 'ASC' } })) out.set(row.paymentId, [...(out.get(row.paymentId) ?? []), row]);
    return out;
  }

  async lock(paymentId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).query('SELECT pg_advisory_xact_lock(hashtext($1))', [`project_payment_path:${paymentId}`]);
  }

  async add(paymentId: string, rows: PaymentStepWrite[], tx: TransactionContext): Promise<void> {
    if (rows.length === 0) return;
    await managerOf(tx, this.repo.manager).getRepository(ProjectPaymentStep).insert(rows.map((r) => ({ paymentId, stepKey: r.stepKey, doneBy: r.doneBy, doneAt: new Date(), fileId: r.fileId ?? null, fileName: r.fileName ?? null, manual: r.manual ?? false, skipped: r.skipped ?? false })));
  }

  async remove(paymentId: string, stepKeys: string[], tx: TransactionContext): Promise<void> {
    if (stepKeys.length === 0) return;
    await managerOf(tx, this.repo.manager).getRepository(ProjectPaymentStep).delete({ paymentId, stepKey: In(stepKeys) });
  }

  async addRevision(paymentId: string, data: { reason: string; requestedBy: string }, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectPaymentDraftRevision).save({ paymentId, ...data });
  }

  async revisions(paymentId: string): Promise<DraftRevisionView[]> {
    return (await this.revs.find({ where: { paymentId }, order: { createdAt: 'ASC' } })).map((r) => ({ reason: r.reason, requestedBy: r.requestedBy, at: r.createdAt }));
  }
}
