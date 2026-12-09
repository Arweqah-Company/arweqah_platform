import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** A custom report a person designed in the report builder and saved by name (FR-278): private to them, or shared with the project's team. */
@Entity('project_saved_reports')
@Index('IDX_project_saved_reports_project', ['projectId'])
export class ProjectSavedReport extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  /** `{ source, columns, filters, groupBy, sort }`: validated against the field catalog before it is stored and again before it runs. */
  @Column({ type: 'jsonb' })
  definition: Record<string, unknown>;

  @Column({ type: 'boolean', default: false })
  shared: boolean;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_saved_reports_project' })
  project?: unknown;

  @ManyToOne('User', { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by', foreignKeyConstraintName: 'FK_project_saved_reports_created_by' })
  creator?: unknown;
}
