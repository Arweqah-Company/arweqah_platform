import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';

/** A module switched off for everyone (FR-282). A module with no row is on. */
@Entity('disabled_modules')
export class DisabledModule {
  @PrimaryColumn({ name: 'module_key', type: 'varchar', length: 40 })
  moduleKey: string;

  @Column({ name: 'disabled_by', type: 'uuid', nullable: true })
  disabledBy: string | null;

  @Column({ name: 'disabled_at', type: 'timestamptz', default: () => 'now()' })
  disabledAt: Date;

  // Constraint only: the account may be removed later, the switch stays.
  @ManyToOne('User', { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'disabled_by', foreignKeyConstraintName: 'FK_disabled_modules_user' })
  user: unknown;
}
