import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** A change request on the contract of a project: its number (`seq`) is per project and never reused. Approved ones move the current contract value. */
@Entity('project_change_requests')
@Index('UQ_project_change_requests_project_seq', ['projectId', 'seq'], { unique: true })
export class ProjectChangeRequest extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'integer' })
  seq: number;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  /** `commercial` or `non_commercial`. */
  @Column({ type: 'varchar', length: 14, default: 'commercial' })
  category: string;

  @Column({ name: 'requested_on', type: 'date' })
  requestedOn: string;

  /** Before tax; positive raises the contract, negative cuts it. */
  @Column({ name: 'value_impact', type: 'numeric', precision: 14, scale: 2, default: 0 })
  valueImpact: string;

  @Column({ name: 'duration_impact', type: 'integer', default: 0 })
  durationImpact: number;

  @Column({ type: 'text', default: '' })
  assessment: string;

  @Column({ type: 'text', default: '' })
  description: string;

  /** `draft`, `sent`, `approved` or `rejected`. */
  @Column({ type: 'varchar', length: 10, default: 'draft' })
  status: string;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @Column({ name: 'decided_by', type: 'uuid', nullable: true })
  decidedBy: string | null;

  @Column({ name: 'decided_at', type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_change_requests_project' })
  project?: unknown;
}

/** The plan deliverables a change request touches. */
@Entity('project_change_request_deliverables')
export class ProjectChangeRequestDeliverable {
  @PrimaryColumn({ name: 'change_request_id', type: 'uuid' })
  changeRequestId: string;

  @PrimaryColumn({ name: 'deliverable_id', type: 'uuid' })
  deliverableId: string;

  @ManyToOne('ProjectChangeRequest', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'change_request_id', foreignKeyConstraintName: 'FK_project_change_request_deliverables_request' })
  request?: unknown;

  @ManyToOne('ProjectPlanItem', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deliverable_id', foreignKeyConstraintName: 'FK_project_change_request_deliverables_item' })
  deliverable?: unknown;
}
