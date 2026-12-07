import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** A target of a project: a measurable result with a value to reach. Its achieved value is never stored: it is the sum of its direct works or the latest manual measurement. */
@Entity('project_targets')
@Index('IDX_project_targets_project', ['projectId'])
export class ProjectTarget extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  /** `main` or `support`. */
  @Column({ type: 'varchar', length: 10, default: 'support' })
  kind: string;

  @Column({ type: 'varchar', length: 200 })
  indicator: string;

  @Column({ type: 'varchar', length: 60 })
  unit: string;

  @Column({ name: 'target_value', type: 'integer' })
  targetValue: number;

  /** `works` (sum of the direct works) or `manual` (latest measurement); chosen when the target is added. */
  @Column({ type: 'varchar', length: 10, default: 'works' })
  source: string;

  @Column({ name: 'owner_user_id', type: 'uuid', nullable: true })
  ownerUserId: string | null;

  @Column({ name: 'period_from', type: 'date', nullable: true })
  periodFrom: string | null;

  @Column({ name: 'period_to', type: 'date', nullable: true })
  periodTo: string | null;

  @Column({ type: 'text', default: '' })
  note: string;

  @Column({ name: 'shared_with_owner', type: 'boolean', default: false })
  sharedWithOwner: boolean;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_targets_project' })
  project?: unknown;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'owner_user_id', foreignKeyConstraintName: 'FK_project_targets_owner' })
  owner?: unknown;
}

/** A work under a target. A `direct` work adds its achieved quantity to the target; an `indirect` one only supports it. */
@Entity('project_target_works')
@Index('IDX_project_target_works_target', ['targetId'])
export class ProjectTargetWork extends BaseEntity {
  @Column({ name: 'target_id', type: 'uuid' })
  targetId: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  /** Free text with suggestions (workshop, training, publication …). */
  @Column({ type: 'varchar', length: 80, default: '' })
  kind: string;

  @Column({ name: 'owner_user_id', type: 'uuid', nullable: true })
  ownerUserId: string | null;

  @Column({ name: 'due_on', type: 'date', nullable: true })
  dueOn: string | null;

  /** `not_started`, `in_progress`, `stalled` or `done`. */
  @Column({ type: 'varchar', length: 12, default: 'not_started' })
  status: string;

  /** `direct` or `indirect`. */
  @Column({ type: 'varchar', length: 10, default: 'direct' })
  contribution: string;

  @Column({ type: 'integer', default: 0 })
  planned: number;

  @Column({ type: 'integer', default: 0 })
  achieved: number;

  @Column({ type: 'text', default: '' })
  notes: string;

  @ManyToOne('ProjectTarget', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'target_id', foreignKeyConstraintName: 'FK_project_target_works_target' })
  target?: unknown;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'owner_user_id', foreignKeyConstraintName: 'FK_project_target_works_owner' })
  owner?: unknown;
}

/** One change of the achieved quantity of a direct work: who, from what to what, and why. */
@Entity('project_target_work_updates')
@Index('IDX_project_target_work_updates_work', ['workId'])
export class ProjectTargetWorkUpdate extends BaseEntity {
  @Column({ name: 'work_id', type: 'uuid' })
  workId: string;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy: string | null;

  @Column({ name: 'from_value', type: 'integer' })
  fromValue: number;

  @Column({ name: 'to_value', type: 'integer' })
  toValue: number;

  @Column({ type: 'varchar', length: 500, default: '' })
  note: string;

  @ManyToOne('ProjectTargetWork', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'work_id', foreignKeyConstraintName: 'FK_project_target_work_updates_work' })
  work?: unknown;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'updated_by', foreignKeyConstraintName: 'FK_project_target_work_updates_user' })
  user?: unknown;
}

/** A dated reading of a manually measured target; the latest by date is its achieved value. */
@Entity('project_target_measurements')
@Index('IDX_project_target_measurements_target', ['targetId'])
export class ProjectTargetMeasurement extends BaseEntity {
  @Column({ name: 'target_id', type: 'uuid' })
  targetId: string;

  @Column({ name: 'measured_on', type: 'date' })
  measuredOn: string;

  @Column({ type: 'integer' })
  value: number;

  @Column({ type: 'varchar', length: 500, default: '' })
  note: string;

  @Column({ name: 'recorded_by', type: 'uuid', nullable: true })
  recordedBy: string | null;

  @ManyToOne('ProjectTarget', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'target_id', foreignKeyConstraintName: 'FK_project_target_measurements_target' })
  target?: unknown;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'recorded_by', foreignKeyConstraintName: 'FK_project_target_measurements_user' })
  user?: unknown;
}
