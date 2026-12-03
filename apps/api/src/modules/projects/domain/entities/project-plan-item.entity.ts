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
