import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** The secret link of a project's owner party (one per project; a new link replaces the old one). Only the hash is searched; the cipher lets the team copy the link again. */
@Entity('project_owner_links')
@Index('UQ_project_owner_links_project', ['projectId'], { unique: true })
@Index('UQ_project_owner_links_token', ['tokenHash'], { unique: true })
export class ProjectOwnerLink extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  /** sha256 (hex) of the token; the token itself is never stored in the clear. */
  @Column({ name: 'token_hash', type: 'varchar', length: 64 })
  tokenHash: string;

  /** The token encrypted with `FieldCipher`, so «copy the link» works later. Never logged or audited. */
  @Column({ name: 'token_cipher', type: 'text' })
  tokenCipher: string;

  @Column({ type: 'varchar', length: 8, default: 'active' })
  status: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  /** When this token was made (a new link after a disable or an expiry resets it). */
  @Column({ name: 'issued_at', type: 'timestamptz', default: () => 'now()' })
  issuedAt: Date;

  @Column({ name: 'allow_requests', type: 'boolean', default: false })
  allowRequests: boolean;

  @Column({ name: 'notify_email', type: 'boolean', default: false })
  notifyEmail: boolean;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @Column({ name: 'disabled_by', type: 'uuid', nullable: true })
  disabledBy: string | null;

  @Column({ name: 'disabled_at', type: 'timestamptz', nullable: true })
  disabledAt: Date | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_owner_links_project' })
  project?: unknown;
}

/** A section of a project shared as a whole with the owner party. No row = closed (the default). */
@Entity('project_owner_shares')
export class ProjectOwnerShare {
  @PrimaryColumn({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @PrimaryColumn({ type: 'varchar', length: 20 })
  section: string;

  @Column({ name: 'shared_by', type: 'uuid', nullable: true })
  sharedBy: string | null;

  @Column({ name: 'shared_at', type: 'timestamptz', default: () => 'now()' })
  sharedAt: Date;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_owner_shares_project' })
  project?: unknown;
}
