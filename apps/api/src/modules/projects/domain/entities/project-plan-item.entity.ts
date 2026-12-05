import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** One row of a project's published plan: a stage, a deliverable, a general activity or a detailed activity (`level` 0–3), in plan order (`seq`). Only an item with nothing under it keeps dates, progress, a person in charge and a milestone mark; the others take theirs from their leaves when shown. */
@Entity('project_plan_items')
@Index('IDX_project_plan_items_project_seq', ['projectId', 'seq'])
export class ProjectPlanItem extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId: string | null;

  @Column({ type: 'int' })
  seq: number;

  @Column({ type: 'smallint' })
  level: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ name: 'planned_start', type: 'date', nullable: true })
  start: string | null;

  @Column({ name: 'planned_end', type: 'date', nullable: true })
  end: string | null;

  @Column({ type: 'smallint', default: 0 })
  progress: number;

  @Column({ name: 'assignee_user_id', type: 'uuid', nullable: true })
  assigneeUserId: string | null;

  @Column({ type: 'boolean', default: false })
  milestone: boolean;

  @Column({ name: 'actual_start', type: 'date', nullable: true })
  actualStart: string | null;

  @Column({ name: 'actual_end', type: 'date', nullable: true })
  actualEnd: string | null;

  @Column({ name: 'no_earlier_than', type: 'date', nullable: true })
  noEarlierThan: string | null;

  @Column({ name: 'binding_date', type: 'date', nullable: true })
  bindingDate: string | null;

  @Column({ type: 'varchar', length: 300, default: '' })
  note: string;

  /** The colour given to the row (`c1`, `c2`, …), or null. */
  @Column({ type: 'varchar', length: 8, nullable: true })
  tone: string | null;

  /** The planned dates as they were when the baseline was set. */
  @Column({ name: 'baseline_start', type: 'date', nullable: true })
  baselineStart: string | null;

  @Column({ name: 'baseline_end', type: 'date', nullable: true })
  baselineEnd: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_plan_items_project' })
  project?: unknown;

  @ManyToOne('ProjectPlanItem', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'parent_id', foreignKeyConstraintName: 'FK_project_plan_items_parent' })
  parent?: unknown;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignee_user_id', foreignKeyConstraintName: 'FK_project_plan_items_assignee' })
  assignee?: unknown;
}
