import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** A request inside a project (the Requests tab): one record for both sides, whichever started it. `step` is the place in its flow (see `requestFlow` in shared); `seq` is its number inside the project. A deleted request stays (soft). */
@Entity('project_requests')
@Index('UQ_project_requests_project_seq', ['projectId', 'seq'], { unique: true })
export class ProjectRequest extends SoftDeletableEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'integer' })
  seq: number;

  /** `approval` or `info`. */
  @Column({ type: 'varchar', length: 8 })
  type: string;

  /** `team` or `owner`: who started it. */
  @Column({ type: 'varchar', length: 8, default: 'team' })
  origin: string;

  @Column({ type: 'varchar', length: 8, default: 'medium' })
  priority: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', default: '' })
  description: string;

  @Column({ name: 'due_at', type: 'timestamptz' })
  dueAt: Date;

  /** Why the due date was changed the last time. */
  @Column({ name: 'due_reason', type: 'varchar', length: 500, default: '' })
  dueReason: string;

  @Column({ type: 'smallint', default: 0 })
  step: number;

  @Column({ type: 'boolean', default: false })
  cancelled: boolean;

  @Column({ name: 'shared_with_owner', type: 'boolean', default: true })
  sharedWithOwner: boolean;

  /** The owner party rejected it (recorded by the team) and nobody has answered yet. */
  @Column({ name: 'rejected_by_owner', type: 'boolean', default: false })
  rejectedByOwner: boolean;

  /** The person in the team who answers (for a request that came from the owner party). */
  @Column({ name: 'assignee_user_id', type: 'uuid', nullable: true })
  assigneeUserId: string | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  /** When the «due tomorrow» notice, the «due today» notice and the «overdue» notice were sent (each once per due date; a new due date clears them). */
  @Column({ name: 'reminded_at', type: 'timestamptz', nullable: true })
  remindedAt: Date | null;

  @Column({ name: 'due_day_notified_at', type: 'timestamptz', nullable: true })
  dueDayNotifiedAt: Date | null;

  @Column({ name: 'overdue_notified_at', type: 'timestamptz', nullable: true })
  overdueNotifiedAt: Date | null;

  @Column({ name: 'deleted_by', type: 'uuid', nullable: true })
  deletedBy: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_requests_project' })
  project?: unknown;
}

/** One line of a request's action log: what was done, by whom, for which side. Rows are only added. */
@Entity('project_request_actions')
export class ProjectRequestAction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_project_request_actions_request')
  @Column({ name: 'request_id', type: 'uuid' })
  requestId: string;

  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId: string | null;

  @Column({ type: 'varchar', length: 20 })
  action: string;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  params: Record<string, string>;

  /** `team` or `owner`: the side the action counts for. */
  @Column({ type: 'varchar', length: 8 })
  side: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne('ProjectRequest', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'request_id', foreignKeyConstraintName: 'FK_project_request_actions_request' })
  request?: unknown;
}

/** A file attached to a request: the stored file of the core files module and its name. */
@Entity('project_request_files')
export class ProjectRequestFile {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_project_request_files_request')
  @Column({ name: 'request_id', type: 'uuid' })
  requestId: string;

  @Column({ name: 'file_id', type: 'uuid' })
  fileId: string;

  @Column({ type: 'varchar', length: 250 })
  name: string;

  @Column({ name: 'added_by', type: 'uuid', nullable: true })
  addedBy: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne('ProjectRequest', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'request_id', foreignKeyConstraintName: 'FK_project_request_files_request' })
  request?: unknown;

  @ManyToOne('StoredFile', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'file_id', foreignKeyConstraintName: 'FK_project_request_files_file' })
  file?: unknown;
}
