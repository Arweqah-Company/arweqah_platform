import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** The one saved draft of a project's plan: a working copy that nobody else sees and that does not change the published plan. Publishing the plan deletes it. */
@Entity('project_plan_drafts')
export class ProjectPlanDraft {
  @PrimaryColumn({ name: 'project_id', type: 'uuid' })
  projectId: string;

  /** The rows of the draft in plan order, as the screen sent them. */
  @Column({ type: 'jsonb' })
  items: unknown[];

  @Column({ name: 'saved_by', type: 'uuid', nullable: true })
  savedBy: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'saved_at', type: 'timestamptz' })
  savedAt: Date;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_plan_drafts_project' })
  project?: unknown;
}
