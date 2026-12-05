import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** One dependency between two plan items: `itemId` depends on `predecessorId` by `type` (FS, SS, FF, SF) with a lag in days (negative = lead). Only items with nothing under them take part; both sides are kept by row id, so the link survives re-ordering and is removed with either row. */
@Entity('project_plan_dependencies')
@Unique('UQ_project_plan_dependencies_pair', ['itemId', 'predecessorId'])
@Index('IDX_project_plan_dependencies_project', ['projectId'])
export class ProjectPlanDependency extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ name: 'item_id', type: 'uuid' })
  itemId: string;

  @Column({ name: 'predecessor_id', type: 'uuid' })
  predecessorId: string;

  @Column({ type: 'varchar', length: 2, default: 'FS' })
  type: string;

  @Column({ type: 'smallint', default: 0 })
  lag: number;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_plan_dependencies_project' })
  project?: unknown;

  @ManyToOne('ProjectPlanItem', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_id', foreignKeyConstraintName: 'FK_project_plan_dependencies_item' })
  item?: unknown;

  @ManyToOne('ProjectPlanItem', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'predecessor_id', foreignKeyConstraintName: 'FK_project_plan_dependencies_predecessor' })
  predecessor?: unknown;
}
