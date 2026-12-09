import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';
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

/** A signed-in person of the owner party: the id is the sha256 of the cookie's secret, never the secret itself. It ends by idle time, by its own end time, by a sign-out, and whenever the person's password changes or access is withdrawn. */
@Entity('project_portal_sessions')
@Index('IDX_project_portal_sessions_stakeholder', ['stakeholderId'])
export class ProjectPortalSession {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ name: 'stakeholder_id', type: 'uuid' })
  stakeholderId: string;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;

  @Column({ name: 'last_seen_at', type: 'timestamptz', default: () => 'now()' })
  lastSeenAt: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ip: string | null;

  @Column({ name: 'user_agent', type: 'varchar', length: 300, nullable: true })
  userAgent: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_portal_sessions_project' })
  project?: unknown;

  @ManyToOne('ProjectStakeholder', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'stakeholder_id', foreignKeyConstraintName: 'FK_project_portal_sessions_stakeholder' })
  stakeholder?: unknown;
}

/** What an owner-party person did, with who they are at that moment (the name and e-mail as a snapshot), when and from where. Rows are only added; an action is final. The payload holds the reason or the new values, never a file or a password. */
/** When a person of the owner party last opened a request: what the team did after it is «new» for them. */
@Entity('project_portal_reads')
export class ProjectPortalRead {
  @PrimaryColumn({ name: 'stakeholder_id', type: 'uuid' })
  stakeholderId: string;

  @PrimaryColumn({ name: 'request_id', type: 'uuid' })
  requestId: string;

  @Column({ name: 'read_at', type: 'timestamptz' })
  readAt: Date;
}

@Entity('project_portal_actions')
@Index('IDX_project_portal_actions_project', ['projectId', 'createdAt'])
export class ProjectPortalAction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ name: 'stakeholder_id', type: 'uuid' })
  stakeholderId: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 254 })
  email: string;

  @Column({ type: 'varchar', length: 40 })
  action: string;

  @Column({ name: 'target_kind', type: 'varchar', length: 20 })
  targetKind: string;

  @Column({ name: 'target_id', type: 'uuid', nullable: true })
  targetId: string | null;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  payload: Record<string, string>;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ip: string | null;

  @Column({ name: 'user_agent', type: 'varchar', length: 300, nullable: true })
  userAgent: string | null;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_portal_actions_project' })
  project?: unknown;

  @ManyToOne('ProjectStakeholder', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'stakeholder_id', foreignKeyConstraintName: 'FK_project_portal_actions_stakeholder' })
  stakeholder?: unknown;
}

/** An invitation e-mail sent to people of the owner party: the message as the manager wrote it (never a password) and what happened to each recipient. Rows are only added. */
@Entity('project_owner_invitations')
@Index('IDX_project_owner_invitations_project', ['projectId', 'createdAt'])
export class ProjectOwnerInvitation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'varchar', length: 200 })
  subject: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ name: 'separate_password', type: 'boolean', default: false })
  separatePassword: boolean;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  recipients: { stakeholderId: string; name: string; email: string; sent: boolean }[];

  @Column({ type: 'varchar', length: 10 })
  status: 'sent' | 'partial' | 'failed';

  @Column({ name: 'sent_by', type: 'uuid', nullable: true })
  sentBy: string | null;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_owner_invitations_project' })
  project?: unknown;
}
