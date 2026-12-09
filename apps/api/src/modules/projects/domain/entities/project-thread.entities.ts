import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';
import { MessageFileBase } from './message-file.base';

/** A conversation of a project: its own (no record) or the one of an item of the records tab. Created when its first message is written. */
@Entity('project_threads')
@Index('UQ_project_threads_project_record', ['projectId', 'recordId'], { unique: true })
export class ProjectThread {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ name: 'record_id', type: 'uuid', nullable: true })
  recordId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_threads_project' })
  project?: unknown;

  @ManyToOne('ProjectRecord', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'record_id', foreignKeyConstraintName: 'FK_project_threads_record' })
  record?: unknown;
}

/** One message of a thread. A reply points at the message it answers; a deleted message keeps its row (it may have replies) with its text and files removed. `sharedWithOwner` is the team's «visible to the client» mark: off unless chosen. */
@Entity('project_thread_messages')
export class ProjectThreadMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_project_thread_messages_thread')
  @Column({ name: 'thread_id', type: 'uuid' })
  threadId: string;

  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId: string | null;

  @Column({ name: 'author_user_id', type: 'uuid', nullable: true })
  authorUserId: string | null;

  /** `team`, or `owner` for an answer written by a person of the owner party in its portal. */
  @Column({ type: 'varchar', length: 8, default: 'team' })
  side: string;

  @Column({ name: 'author_stakeholder_id', type: 'uuid', nullable: true })
  authorStakeholderId: string | null;

  /** For an owner message: the person's name as it was then. */
  @Column({ name: 'author_name', type: 'varchar', length: 200, nullable: true })
  authorName: string | null;

  @Column({ type: 'text', default: '' })
  body: string;

  @Column({ name: 'shared_with_owner', type: 'boolean', default: false })
  sharedWithOwner: boolean;

  @Column({ type: 'boolean', default: false })
  edited: boolean;

  @Column({ type: 'boolean', default: false })
  deleted: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => ProjectThread, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thread_id', foreignKeyConstraintName: 'FK_project_thread_messages_thread' })
  thread?: ProjectThread;

  @ManyToOne(() => ProjectThreadMessage, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'parent_id', foreignKeyConstraintName: 'FK_project_thread_messages_parent' })
  parent?: ProjectThreadMessage;

  @ManyToOne('User')
  @JoinColumn({ name: 'author_user_id', foreignKeyConstraintName: 'FK_project_thread_messages_author' })
  author?: unknown;
}

/** A file attached to a message (the stored file of the core files module). */
@Entity('project_thread_message_files')
@Index('IDX_project_thread_message_files_message', ['messageId'])
export class ProjectThreadMessageFile extends MessageFileBase {
  @ManyToOne(() => ProjectThreadMessage, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'message_id', foreignKeyConstraintName: 'FK_project_thread_message_files_message' })
  message?: ProjectThreadMessage;

  @ManyToOne('StoredFile', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'file_id', foreignKeyConstraintName: 'FK_project_thread_message_files_file' })
  file?: unknown;
}

/** A person a message mentions with `@`. */
@Entity('project_thread_mentions')
@Index('IDX_project_thread_mentions_user', ['userId'])
export class ProjectThreadMention {
  @PrimaryColumn({ name: 'message_id', type: 'uuid' })
  messageId: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => ProjectThreadMessage, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'message_id', foreignKeyConstraintName: 'FK_project_thread_mentions_message' })
  message?: ProjectThreadMessage;

  @ManyToOne('User', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'FK_project_thread_mentions_user' })
  user?: unknown;
}

/** When a person last read a thread: what came after is «unread» for them. */
@Entity('project_thread_reads')
export class ProjectThreadRead {
  @PrimaryColumn({ name: 'thread_id', type: 'uuid' })
  threadId: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'read_at', type: 'timestamptz' })
  readAt: Date;

  @ManyToOne(() => ProjectThread, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thread_id', foreignKeyConstraintName: 'FK_project_thread_reads_thread' })
  thread?: ProjectThread;

  @ManyToOne('User', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'FK_project_thread_reads_user' })
  user?: unknown;
}
