import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectPaymentRepository } from '../../domain/contracts/project-payment.repository';
import { ProjectPayment, ProjectPaymentDeliverable } from '../../domain/entities/project-payment.entities';
import type { PaymentView, PaymentWrite } from '../../domain/types/project-payment.types';

@Injectable()
export class TypeOrmProjectPaymentRepository extends ProjectPaymentRepository {
  constructor(
    @InjectRepository(ProjectPayment) private readonly repo: Repository<ProjectPayment>,
    @InjectRepository(ProjectPaymentDeliverable) private readonly links: Repository<ProjectPaymentDeliverable>,
  ) {
    super();
  }

  async list(projectId: string): Promise<PaymentView[]> {
    const rows = await this.repo.find({ where: { projectId }, order: { position: 'ASC' } });
    if (rows.length === 0) return [];
    const links = await this.links.find({ where: { paymentId: In(rows.map((r) => r.id)) } });
    return rows.map((r) => ({ id: r.id, projectId: r.projectId, position: r.position, name: r.name, percent: Number(r.percent), amount: r.amount === null ? null : Number(r.amount), dueOn: r.dueOn, deliverableIds: links.filter((l) => l.paymentId === r.id).map((l) => l.deliverableId) }));
  }

  async replace(projectId: string, rows: PaymentWrite[], tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    const repo = manager.getRepository(ProjectPayment);
    const keep = rows.flatMap((r) => (r.id ? [r.id] : []));
    await repo.delete(keep.length ? { projectId, id: Not(In(keep)) } : { projectId });
    for (const [position, row] of rows.entries()) {
      const fields = { position, name: row.name, percent: String(row.percent), amount: String(row.amount), dueOn: row.dueOn };
      const id = row.id ? await this.keep(repo, projectId, row.id, fields) : (await repo.save({ projectId, ...fields })).id;
      const linkRepo = manager.getRepository(ProjectPaymentDeliverable);
      await linkRepo.delete({ paymentId: id });
      if (row.deliverableIds.length) await linkRepo.insert(row.deliverableIds.map((deliverableId) => ({ paymentId: id, deliverableId })));
    }
  }

  private async keep(repo: Repository<ProjectPayment>, projectId: string, id: string, fields: { position: number; name: string; percent: string; amount: string; dueOn: string | null }): Promise<string> {
    await repo.update({ id, projectId }, fields);
    return id;
  }
}
