import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import type { ProblemFixMode, ProblemFixOutcome, ProblemFixStatus } from '@arweqah-platform/shared';
import { BaseEntity } from '../../../../common/domain/base.entity';

/**
 * One try of the automatic fixing of a problem report (the owner pressed «Solve with Claude» on a ticket).
 * The row is the record of the run: where it stands, the pull requests, what the workflow answered and why it stopped.
 * At most one run per ticket is active at a time (the partial unique index).
 */
@Entity('problem_fix_runs')
@Index('IDX_problem_fix_runs_ticket', ['ticketId', 'startedAt'])
@Index('UQ_problem_fix_runs_active', ['ticketId'], { unique: true, where: `"status" IN ('queued','dispatched','fixing','dev_pr_open','dev_merged','live_pr_open','live_merged')` })
export class ProblemFixRun extends BaseEntity {
  @Column({ name: 'ticket_id', type: 'uuid' })
  ticketId: string;

  @Column({ name: 'started_by', type: 'uuid' })
  startedBy: string;

  /** The mode at the moment of the press (a later change of the settings does not move a run that has begun). */
  @Column({ type: 'varchar', length: 20 })
  mode: ProblemFixMode;

  @Column({ type: 'varchar', length: 30, default: 'queued' })
  status: ProblemFixStatus;

  @Column({ name: 'github_run_id', type: 'bigint', nullable: true, transformer: { to: (v: number | null) => v, from: (v: string | null) => (v === null ? null : Number(v)) } })
  githubRunId: number | null;

  @Column({ name: 'dev_pr_number', type: 'int', nullable: true })
  devPrNumber: number | null;

  @Column({ name: 'dev_pr_url', type: 'varchar', length: 300, nullable: true })
  devPrUrl: string | null;

  @Column({ name: 'live_pr_number', type: 'int', nullable: true })
  livePrNumber: number | null;

  @Column({ name: 'live_pr_url', type: 'varchar', length: 300, nullable: true })
  livePrUrl: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  outcome: ProblemFixOutcome | null;

  /** What was written on the ticket (plain text). */
  @Column({ name: 'comment_ar', type: 'text', nullable: true })
  comment: string | null;

  @Column({ name: 'log_entry', type: 'varchar', length: 300, nullable: true })
  logEntry: string | null;

  @Column({ type: 'text', nullable: true })
  error: string | null;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  /** After this moment the workflow's token stops working and the run is closed as failed. */
  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt: Date | null;

  @ManyToOne('Ticket', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id', foreignKeyConstraintName: 'FK_problem_fix_runs_ticket' })
  private readonly ticketFk?: unknown;

  @ManyToOne('User', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'started_by', foreignKeyConstraintName: 'FK_problem_fix_runs_user' })
  private readonly startedByFk?: unknown;
}
