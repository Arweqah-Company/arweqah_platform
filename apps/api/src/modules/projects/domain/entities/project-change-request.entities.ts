import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** A change request on the contract of a project: its number (`seq`) is per project and never reused. Nothing in it changes a value by itself (FR-275): its items are executed by the manager. */
@Entity('project_change_requests')
@Index('UQ_project_change_requests_project_seq', ['projectId', 'seq'], { unique: true })
export class ProjectChangeRequest extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'integer' })
  seq: number;

  @Column({ type: 'varchar', length: 200 })
  title: string;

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

  /** The signed addendum (a stored file); optional, and its absence never stops an item from being executed. */
  @Column({ name: 'addendum_file_id', type: 'uuid', nullable: true })
  addendumFileId: string | null;

  /** `draft`, `sent`, `approved`, `rejected` or `cancelled`. */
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

/** One «send to the client» of a change request: who it went to, the subject, whether the PDF was attached and how it ended. `failed_emails` holds the addresses still to retry. */
@Entity('project_change_emails')
export class ProjectChangeEmail extends BaseEntity {
  @Column({ name: 'change_id', type: 'uuid' })
  changeId: string;

  @Column({ name: 'to_emails', type: 'jsonb' })
  toEmails: string[];

  @Column({ name: 'failed_emails', type: 'jsonb', default: () => "'[]'" })
  failedEmails: string[];

  @Column({ type: 'varchar', length: 200 })
  subject: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ name: 'attach_pdf', type: 'boolean' })
  attachPdf: boolean;

  @Column({ type: 'varchar', length: 10 })
  status: string;

  @Column({ type: 'text', nullable: true })
  error: string | null;

  @Column({ name: 'sent_by', type: 'uuid', nullable: true })
  sentBy: string | null;

  @ManyToOne('ProjectChangeRequest', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'change_id', foreignKeyConstraintName: 'FK_project_change_emails_change' })
  change?: unknown;
}
