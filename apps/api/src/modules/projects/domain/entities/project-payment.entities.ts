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

  /** The share of the contract value, worked out from `amount` when the payment is saved (kept for the reports that read it). */
  @Column({ type: 'numeric', precision: 5, scale: 2 })
  percent: string;

  /** What is written (FR-287): the amount before tax in SAR. Null only for a payment saved by percent before that, on a project with no contract value yet. */
  @Column({ type: 'numeric', precision: 16, scale: 2, nullable: true })
  amount: string | null;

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

/** A step of a payment's billing path that was done: who, when, the file of an attaching step, and whether it was moved by hand or skipped. The first stage has no steps; moving it by hand is the pseudo-step `deliv`. */
@Entity('project_payment_steps')
export class ProjectPaymentStep {
  @PrimaryColumn({ name: 'payment_id', type: 'uuid' })
  paymentId: string;

  @PrimaryColumn({ name: 'step_key', type: 'varchar', length: 20 })
  stepKey: string;

  @Column({ name: 'done_by', type: 'uuid', nullable: true })
  doneBy: string | null;

  @Column({ name: 'done_at', type: 'timestamptz' })
  doneAt: Date;

  @Column({ name: 'file_id', type: 'uuid', nullable: true })
  fileId: string | null;

  @Column({ name: 'file_name', type: 'varchar', length: 255, nullable: true })
  fileName: string | null;

  @Column({ type: 'boolean', default: false })
  manual: boolean;

  @Column({ type: 'boolean', default: false })
  skipped: boolean;

  @ManyToOne('ProjectPayment', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'payment_id', foreignKeyConstraintName: 'FK_project_payment_steps_payment' })
  payment?: unknown;
}

/** A request to change an issued invoice draft: the reason, who asked, when. Kept for good. */
@Entity('project_payment_draft_revisions')
export class ProjectPaymentDraftRevision extends BaseEntity {
  @Column({ name: 'payment_id', type: 'uuid' })
  paymentId: string;

  @Column({ type: 'text' })
  reason: string;

  @Column({ name: 'requested_by', type: 'uuid', nullable: true })
  requestedBy: string | null;

  @ManyToOne('ProjectPayment', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'payment_id', foreignKeyConstraintName: 'FK_project_payment_draft_revisions_payment' })
  payment?: unknown;
}
