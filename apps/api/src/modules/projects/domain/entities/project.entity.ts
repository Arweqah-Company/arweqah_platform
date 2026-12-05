import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** A project. Phase 1 holds what the form writes (name, code, manager, portfolio, client, dates); the interior (contract, plan, budget…) comes in phase 2. */
@Entity('projects')
export class Project extends SoftDeletableEntity {
  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Index('UQ_projects_zoho_code', { unique: true, where: 'deleted_at IS NULL AND zoho_code IS NOT NULL' })
  @Column({ name: 'zoho_code', type: 'varchar', length: 50, nullable: true })
  zohoCode: string | null;

  @Column({ name: 'manager_user_id', type: 'uuid', nullable: true })
  managerUserId: string | null;

  @Index('IDX_projects_portfolio')
  @Column({ name: 'portfolio_id', type: 'uuid', nullable: true })
  portfolioId: string | null;

  @Index('IDX_projects_client')
  @Column({ name: 'client_id', type: 'uuid', nullable: true })
  clientId: string | null;

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate: string | null;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate: string | null;

  /** 0 setup … 4 closing (the five stages). */
  @Column({ type: 'smallint', default: 0 })
  stage: number;

  /** 3 = detailed activity is the last plan level (the default), 2 = general activity. */
  @Column({ name: 'plan_last_level', type: 'smallint', default: 3 })
  planLastLevel: number;

  /** How the plan's dates are filled: `manual` (typed) or `auto` (from the project start, durations and dependencies). */
  @Column({ name: 'plan_date_mode', type: 'varchar', length: 10, default: 'manual' })
  planDateMode: string;

  /** The baseline cycle: none, proposed, submitted (locked), approved (locked). */
  @Column({ name: 'plan_baseline_state', type: 'varchar', length: 12, default: 'none' })
  planBaselineState: string;

  /** The data date of the plan: progress is measured up to it. */
  @Column({ name: 'plan_data_date', type: 'date', nullable: true })
  planDataDate: string | null;

  /** The sections hidden for this project (overview and settings are never hidden). */
  @Column({ name: 'hidden_sections', type: 'jsonb', default: () => "'[]'" })
  hiddenSections: string[];

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'manager_user_id', foreignKeyConstraintName: 'FK_projects_manager' })
  manager?: unknown;

  @ManyToOne('Portfolio', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'portfolio_id', foreignKeyConstraintName: 'FK_projects_portfolio' })
  portfolio?: unknown;

  @ManyToOne('Client', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'client_id', foreignKeyConstraintName: 'FK_projects_client' })
  client?: unknown;
}

export const PROJECT_ENTITIES = [Project];
