import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * A person's own mark on a closed ticket (FR-233): `archived_at` = they archived it, `restored_at` = they took it back. Both empty never
 * happens; no row at all = the platform's automatic rule (a closed ticket leaves the lists `archive_after_days` after it closed).
 * Archived now = archived after the last restore; after a restore the number of days starts again from the restore.
 */
@Entity('ticket_archives')
@Index('IDX_ticket_archives_user', ['userId'])
export class TicketArchive {
  @PrimaryColumn({ name: 'ticket_id', type: 'uuid' })
  ticketId: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'archived_at', type: 'timestamptz', nullable: true })
  archivedAt: Date | null;

  @Column({ name: 'restored_at', type: 'timestamptz', nullable: true })
  restoredAt: Date | null;

  @ManyToOne('Ticket', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id', foreignKeyConstraintName: 'FK_ticket_archives_ticket' })
  private readonly ticketFk?: unknown;

  @ManyToOne('User', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'FK_ticket_archives_user' })
  private readonly userFk?: unknown;
}

/** The settings of the tickets module: one row, `id` = 1 (the migration inserts it). */
@Entity('ticket_settings')
export class TicketSettings {
  @PrimaryColumn({ type: 'smallint' })
  id: number;

  /** A closed ticket leaves every list this many days after it closed (or after the person restored it). */
  @Column({ name: 'archive_after_days', type: 'int', default: 30 })
  archiveAfterDays: number;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
