import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** A payment of the project's contract: its share of the contract value and its due date. `position` is its place in the list. */
@Entity('project_payments')
export class ProjectPayment extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'integer' })
  position: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'numeric', precision: 5, scale: 2 })
  percent: string;

  @Column({ name: 'due_on', type: 'date', nullable: true })
  dueOn: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_payments_project' })
  project?: unknown;
}

/** The plan deliverables a payment is tied to. */
@Entity('project_payment_deliverables')
export class ProjectPaymentDeliverable {
  @PrimaryColumn({ name: 'payment_id', type: 'uuid' })
  paymentId: string;

  @PrimaryColumn({ name: 'deliverable_id', type: 'uuid' })
  deliverableId: string;

  @ManyToOne('ProjectPayment', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'payment_id', foreignKeyConstraintName: 'FK_project_payment_deliverables_payment' })
  payment?: unknown;

  @ManyToOne('ProjectPlanItem', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deliverable_id', foreignKeyConstraintName: 'FK_project_payment_deliverables_item' })
  deliverable?: unknown;
}
