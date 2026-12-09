import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** One periodic status report of a project (FR-276): numbered per project, a draft until it is issued, then frozen with the figures it showed. */
@Entity('project_reports')
@Index('UQ_project_reports_number', ['projectId', 'number'], { unique: true })
export class ProjectReport extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'integer' })
  number: number;

  @Column({ name: 'period_from', type: 'date' })
  periodFrom: string;

  @Column({ name: 'period_to', type: 'date' })
  periodTo: string;

  /** `on_track`, `at_risk` or `off_track`: chosen by hand. */
  @Column({ name: 'declared_status', type: 'varchar', length: 12 })
  declaredStatus: string;

  @Column({ type: 'text', default: '' })
  summary: string;

  /** `draft` or `issued`. */
  @Column({ type: 'varchar', length: 8, default: 'draft' })
  state: string;

  /** Shown in the owner party's portal once issued; withdrawing it hides it again. */
  @Column({ name: 'shared_with_owner', type: 'boolean', default: false })
  sharedWithOwner: boolean;

  /** The optional sections that are on, a comment under each section and the extra «detailed views». */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  sections: Record<string, unknown>;

  /** The figures as they were when the report was issued; null for a draft (a draft shows the live figures). */
  @Column({ type: 'jsonb', nullable: true })
  snapshot: Record<string, unknown> | null;

  @Column({ name: 'issued_at', type: 'timestamptz', nullable: true })
  issuedAt: Date | null;

  @Column({ name: 'issued_by', type: 'uuid', nullable: true })
  issuedBy: string | null;

  /** The issued report this one corrects. */
  @Column({ name: 'corrects_report_id', type: 'uuid', nullable: true })
  correctsReportId: string | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_reports_project' })
  project?: unknown;
}

/** What a project's reports use: how often, what the owner party's copy holds, and the thresholds of the computed status. One row per project, made on first use. */
@Entity('project_report_settings')
@Index('UQ_project_report_settings_project', ['projectId'], { unique: true })
export class ProjectReportSettings extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'varchar', length: 10, default: 'weekly' })
  frequency: string;

  @Column({ name: 'owner_detail', type: 'varchar', length: 10, default: 'summary' })
  ownerDetail: string;

  @Column({ name: 'owner_sections', type: 'jsonb', default: () => `'["changes","upcoming"]'` })
  ownerSections: string[];

  @Column({ type: 'jsonb', default: () => `'{"onTrackGap":5,"atRiskGap":15,"onTrackLate":10,"atRiskLate":25}'` })
  thresholds: Record<string, number>;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_report_settings_project' })
  project?: unknown;
}
