import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import type { ProblemFixMode } from '@arweqah-platform/shared';

/** The settings of the automatic fixing of problem reports: one row, `id` = 1 (the migration inserts it). */
@Entity('problem_fix_settings')
export class ProblemFixSettings {
  @PrimaryColumn({ type: 'smallint' })
  id: number;

  @Column({ type: 'boolean', default: false })
  enabled: boolean;

  @Column({ type: 'varchar', length: 20, default: 'dry_run' })
  mode: ProblemFixMode;

  @Column({ name: 'max_runs_per_day', type: 'int', default: 5 })
  maxRunsPerDay: number;

  @Column({ name: 'max_files', type: 'int', default: 15 })
  maxFiles: number;

  @Column({ name: 'max_lines', type: 'int', default: 400 })
  maxLines: number;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
