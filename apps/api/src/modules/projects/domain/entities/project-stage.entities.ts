import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';

/** An item of a stage list marked complete in one project (the item is a stage-list item or one of the project's own extras). */
@Entity('project_stage_checks')
export class ProjectStageCheck {
  @PrimaryColumn({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @PrimaryColumn({ name: 'item_id', type: 'uuid' })
  itemId: string;

  @Column({ name: 'checked_by', type: 'uuid', nullable: true })
  checkedBy: string | null;

  @CreateDateColumn({ name: 'checked_at', type: 'timestamptz' })
  checkedAt: Date;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_stage_checks_project' })
  project?: unknown;
}

/** An item skipped in one project (it will not be done now and does not hold the project back from the next stage). */
@Entity('project_stage_skips')
export class ProjectStageSkip {
  @PrimaryColumn({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @PrimaryColumn({ name: 'item_id', type: 'uuid' })
  itemId: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  reason: string | null;

  @Column({ name: 'skipped_by', type: 'uuid', nullable: true })
  skippedBy: string | null;

  @CreateDateColumn({ name: 'skipped_at', type: 'timestamptz' })
  skippedAt: Date;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_stage_skips_project' })
  project?: unknown;
}

/** An exceptional item of a stage list for one project only (it never enters the base lists). */
@Entity('project_stage_extra_items')
export class ProjectStageExtraItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_project_stage_extra_items_project')
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'smallint' })
  stage: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ name: 'link_kind', type: 'varchar', length: 12, default: 'none' })
  linkKind: string;

  @Column({ name: 'link_ref', type: 'varchar', length: 30, nullable: true })
  linkRef: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_stage_extra_items_project' })
  project?: unknown;
}
