import { Column, Entity, Index } from 'typeorm';
import { SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** An owner party of projects (a ministry, an authority…). Its people are the stakeholders of each project (phase 2), not contacts here. */
@Entity('clients')
export class Client extends SoftDeletableEntity {
  @Index('UQ_clients_name', { unique: true, where: 'deleted_at IS NULL' })
  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;
}

export const CLIENT_ENTITIES = [Client];
