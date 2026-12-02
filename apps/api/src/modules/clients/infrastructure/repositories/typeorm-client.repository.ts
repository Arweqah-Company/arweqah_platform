import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ClientRepository } from '../../domain/contracts/client.repository';
import { Client } from '../../domain/entities/client.entity';
import type { ClientView, ClientWrite } from '../../domain/types/client.types';

const toView = (c: Client): ClientView => ({ id: c.id, name: c.name, email: c.email, phone: c.phone });

@Injectable()
export class TypeOrmClientRepository extends ClientRepository {
  constructor(@InjectRepository(Client) private readonly repo: Repository<Client>) {
    super();
  }

  async list(): Promise<ClientView[]> {
    return (await this.repo.find({ order: { name: 'ASC' } })).map(toView);
  }

  async find(id: string): Promise<ClientView | null> {
    const client = await this.repo.findOneBy({ id });
    return client ? toView(client) : null;
  }

  async nameTaken(name: string, exceptId?: string): Promise<boolean> {
    const query = this.repo.createQueryBuilder('c').where('lower(btrim(c.name)) = lower(btrim(:name))', { name });
    if (exceptId) query.andWhere('c.id <> :exceptId', { exceptId });
    return (await query.getCount()) > 0;
  }

  async insert(data: ClientWrite, tx: TransactionContext): Promise<string> {
    const saved = await managerOf(tx, this.repo.manager).getRepository(Client).save({ name: data.name, email: data.email, phone: data.phone });
    return saved.id;
  }

  async update(id: string, data: ClientWrite, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(Client).update({ id }, { name: data.name, email: data.email, phone: data.phone });
  }

  async softDelete(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(Client).softDelete({ id });
  }
}
