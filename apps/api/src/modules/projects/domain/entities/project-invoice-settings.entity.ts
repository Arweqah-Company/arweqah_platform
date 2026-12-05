import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';

/** The billing path of one project (settings → billing path): the order of the five fixed stages, the day it is effective from, and the two durations. No row = the defaults. */
@Entity('project_invoice_settings')
export class ProjectInvoiceSettings {
  @PrimaryColumn({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ name: 'stage_order', type: 'jsonb' })
  stageOrder: string[];

  @Column({ name: 'effective_from', type: 'date', nullable: true })
  effectiveFrom: string | null;

  @Column({ name: 'issue_days', type: 'int', default: 3 })
  issueDays: number;

  @Column({ name: 'cert_alert_days', type: 'int', default: 30 })
  certAlertDays: number;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_invoice_settings_project' })
  project?: unknown;
}
