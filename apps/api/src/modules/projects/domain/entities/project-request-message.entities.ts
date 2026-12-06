import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** One message in the conversation of a request. A reply points at the message it answers (`parentId`); a deleted message keeps its row (it may have replies) with its text and files removed. */
@Entity('project_request_messages')
export class ProjectRequestMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_project_request_messages_request')
  @Column({ name: 'request_id', type: 'uuid' })
  requestId: string;

  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId: string | null;

  @Column({ name: 'author_user_id', type: 'uuid', nullable: true })
  authorUserId: string | null;

  /** For a message of the owner party: the person of the owner party who wrote it, and their name as it was then. */
  @Column({ name: 'author_stakeholder_id', type: 'uuid', nullable: true })
  authorStakeholderId: string | null;

  @Column({ name: 'author_name', type: 'varchar', length: 200, nullable: true })
  authorName: string | null;

  /** `team` or `owner`. */
  @Column({ type: 'varchar', length: 8, default: 'team' })
  side: string;

  @Column({ type: 'text', default: '' })
  body: string;

  @Column({ type: 'boolean', default: false })
  edited: boolean;

  @Column({ type: 'boolean', default: false })
  deleted: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne('ProjectRequest', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'request_id', foreignKeyConstraintName: 'FK_project_request_messages_request' })
  request?: unknown;

  @ManyToOne(() => ProjectRequestMessage, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'parent_id', foreignKeyConstraintName: 'FK_project_request_messages_parent' })
  parent?: ProjectRequestMessage;
}

/** A file attached to a message (the stored file of the core files module). */
@Entity('project_request_message_files')
export class ProjectRequestMessageFile {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_project_request_message_files_message')
  @Column({ name: 'message_id', type: 'uuid' })
  messageId: string;

  @Column({ name: 'file_id', type: 'uuid' })
  fileId: string;

  @Column({ type: 'varchar', length: 250 })
  name: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => ProjectRequestMessage, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'message_id', foreignKeyConstraintName: 'FK_project_request_message_files_message' })
  message?: ProjectRequestMessage;

  @ManyToOne('StoredFile', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'file_id', foreignKeyConstraintName: 'FK_project_request_message_files_file' })
  file?: unknown;
}

/** «Like» of a message by a person: one per person. */
@Entity('project_request_message_likes')
export class ProjectRequestMessageLike {
  @PrimaryColumn({ name: 'message_id', type: 'uuid' })
  messageId: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => ProjectRequestMessage, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'message_id', foreignKeyConstraintName: 'FK_project_request_message_likes_message' })
  message?: ProjectRequestMessage;
}
