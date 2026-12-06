import { Column, Entity, Index, JoinColumn, ManyToOne, OneToOne, PrimaryColumn } from 'typeorm';
import { SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** A person of the owner party in one project (settings → stakeholders). The e-mail is their login to the owner link and is unique among the live stakeholders of the project (ignoring case). */
@Entity('project_stakeholders')
@Index('UQ_project_stakeholders_email', ['projectId', 'email'], { unique: true, where: 'deleted_at IS NULL' })
export class ProjectStakeholder extends SoftDeletableEntity {
  @Index('IDX_project_stakeholders_project')
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'varchar', length: 200 })
  email: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  /** Who deleted it (for the «Deleted items» tab). */
  @Column({ name: 'deleted_by', type: 'uuid', nullable: true })
  deletedBy: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_stakeholders_project' })
  project?: unknown;

  @OneToOne('ProjectStakeholderAccess', 'stakeholder')
  access?: unknown;
}

/** Whether a stakeholder may enter the owner link: `on` with a password (stored only as a hash), `off` after the access was withdrawn. No row = never granted. */
@Entity('project_stakeholder_access')
export class ProjectStakeholderAccess {
  @PrimaryColumn({ name: 'stakeholder_id', type: 'uuid' })
  stakeholderId: string;

  @Column({ type: 'varchar', length: 8 })
  status: string;

  /** scrypt hash of the password; never logged or audited; cleared when the access is withdrawn. */
  @Column({ name: 'password_hash', type: 'varchar', length: 200, nullable: true })
  passwordHash: string | null;

  @Column({ name: 'granted_by', type: 'uuid', nullable: true })
  grantedBy: string | null;

  @Column({ name: 'granted_at', type: 'timestamptz', nullable: true })
  grantedAt: Date | null;

  @Column({ name: 'revoked_by', type: 'uuid', nullable: true })
  revokedBy: string | null;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  /** Wrong passwords since the last good sign-in (or since a lock ended). */
  @Column({ name: 'failed_count', type: 'integer', default: 0 })
  failedCount: number;

  /** While in the future, the person cannot sign in even with the right password. */
  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @OneToOne('ProjectStakeholder', 'access', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'stakeholder_id', foreignKeyConstraintName: 'FK_project_stakeholder_access_stakeholder' })
  stakeholder?: unknown;
}
