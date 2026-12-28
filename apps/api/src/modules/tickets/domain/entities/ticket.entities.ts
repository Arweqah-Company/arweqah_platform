import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { BaseEntity, SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** A department that receives tickets. The key is the organization node itself, so "desk id" and "department id" are the same value. */
@Entity('ticket_desks')
export class TicketDesk {
  @PrimaryColumn({ name: 'org_node_id', type: 'uuid' })
  orgNodeId: string;

  /** `active` receives tickets, `paused` is listed but disabled, `stopped` is not listed. */
  @Column({ name: 'reception_status', type: 'varchar', length: 10, default: 'stopped' })
  receptionStatus: string;

  @Column({ name: 'description_ar', type: 'text', nullable: true })
  descriptionAr: string | null;

  @Column({ name: 'description_en', type: 'text', nullable: true })
  descriptionEn: string | null;

  @Column({ name: 'accepts_personal', type: 'boolean', default: false })
  acceptsPersonal: boolean;

  /** Working days. */
  @Column({ name: 'default_due_days', type: 'int', default: 3 })
  defaultDueDays: number;

  /** Working days. */
  @Column({ name: 'min_lead_days', type: 'int', default: 0 })
  minLeadDays: number;

  /** The next four are calendar days. */
  @Column({ name: 'auto_close_days', type: 'int', default: 4 })
  autoCloseDays: number;

  @Column({ name: 'reopen_window_days', type: 'int', default: 7 })
  reopenWindowDays: number;

  @Column({ name: 'stale_after_days', type: 'int', default: 14 })
  staleAfterDays: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne('OrgNode', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'org_node_id', foreignKeyConstraintName: 'FK_ticket_desks_node' })
  private readonly nodeFk?: unknown;
}

@Entity('ticket_types')
export class TicketType extends BaseEntity {
  @Index('IDX_ticket_types_desk')
  @Column({ name: 'desk_id', type: 'uuid' })
  deskId: string;

  @Column({ name: 'name_ar', type: 'varchar', length: 120 })
  nameAr: string;

  @Column({ name: 'name_en', type: 'varchar', length: 120 })
  nameEn: string;

  @Column({ name: 'description_ar', type: 'text', nullable: true })
  descriptionAr: string | null;

  @Column({ name: 'description_en', type: 'text', nullable: true })
  descriptionEn: string | null;

  /** What the sender must put in a ticket of this type to make it easy to answer (sanitized HTML). */
  @Column({ name: 'instructions_ar', type: 'text', nullable: true })
  instructionsAr: string | null;

  @Column({ name: 'instructions_en', type: 'text', nullable: true })
  instructionsEn: string | null;

  /** Working days; null = the desk's default. */
  @Column({ name: 'due_days', type: 'int', nullable: true })
  dueDays: number | null;

  @Column({ name: 'is_personal', type: 'boolean', default: false })
  isPersonal: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder: number;

  /** Whose name its tickets may be raised in: person, unit, project (FR-296). */
  @Column({ name: 'requester_kinds', type: 'varchar', length: 10, array: true, default: () => "'{person}'" })
  requesterKinds: string[];

  @ManyToOne('TicketDesk', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'desk_id', foreignKeyConstraintName: 'FK_ticket_types_desk' })
  private readonly deskFk?: unknown;
}

/** A field a ticket type asks its senders for (FR-295). A removed field that has values stays, inactive. */
@Entity('ticket_type_fields')
@Index('IDX_ticket_type_fields_type', ['typeId'])
export class TicketTypeField {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_ticket_type_fields' })
  id: string;

  @Column({ name: 'type_id', type: 'uuid' })
  typeId: string;

  @Column({ name: 'label_ar', type: 'varchar', length: 120 })
  labelAr: string;

  @Column({ name: 'label_en', type: 'varchar', length: 120 })
  labelEn: string;

  @Column({ type: 'varchar', length: 20 })
  kind: string;

  @Column({ type: 'boolean', default: false })
  required: boolean;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  options: unknown;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @ManyToOne('TicketType', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'type_id', foreignKeyConstraintName: 'FK_ticket_type_fields_type' })
  private readonly typeFk?: unknown;
}

/** What a sender filled in a custom field, with the field's names as they were then. */
@Entity('ticket_field_values')
@Index('UQ_ticket_field_values', ['ticketId', 'fieldId'], { unique: true })
export class TicketFieldValue {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_ticket_field_values' })
  id: string;

  @Column({ name: 'ticket_id', type: 'uuid' })
  ticketId: string;

  @Column({ name: 'field_id', type: 'uuid' })
  fieldId: string;

  @Column({ name: 'label_ar', type: 'varchar', length: 120 })
  labelAr: string;

  @Column({ name: 'label_en', type: 'varchar', length: 120 })
  labelEn: string;

  @Column({ type: 'varchar', length: 20 })
  kind: string;

  @Column({ type: 'jsonb' })
  value: unknown;

  @ManyToOne('Ticket', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id', foreignKeyConstraintName: 'FK_ticket_field_values_ticket' })
  private readonly ticketFk?: unknown;

  @ManyToOne('TicketTypeField')
  @JoinColumn({ name: 'field_id', foreignKeyConstraintName: 'FK_ticket_field_values_field' })
  private readonly fieldFk?: unknown;
}

/** The employees of the unit who answer the tickets of a type (one or more). With one the ticket is assigned to them; with several the first to reply takes it. */
@Entity('ticket_type_handlers')
@Index('IDX_ticket_type_handlers_user', ['userId'])
export class TicketTypeHandler {
  @PrimaryColumn({ name: 'type_id', type: 'uuid' })
  typeId: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne('TicketType', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'type_id', foreignKeyConstraintName: 'FK_ticket_type_handlers_type' })
  private readonly typeFk?: unknown;

  @ManyToOne('User', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'FK_ticket_type_handlers_user' })
  private readonly userFk?: unknown;
}

@Entity('tickets')
export class Ticket extends SoftDeletableEntity {
  /** Human number shown as TKT-000123, from a database sequence. */
  @Index('UQ_tickets_number', { unique: true })
  @Column({ type: 'bigint', generated: 'increment' })
  number: string;

  @Index('IDX_tickets_sender')
  @Column({ name: 'sender_user_id', type: 'uuid' })
  senderUserId: string;

  @Column({ name: 'desk_id', type: 'uuid' })
  deskId: string;

  @Column({ name: 'type_id', type: 'uuid' })
  typeId: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', default: '' })
  details: string;

  /** Why it is urgent (FR-297). */
  @Column({ name: 'urgent_reason', type: 'varchar', length: 500, nullable: true })
  urgentReason: string | null;

  @Column({ name: 'requester_kind', type: 'varchar', length: 10, default: 'person' })
  requesterKind: string;

  @Column({ name: 'requester_unit_id', type: 'uuid', nullable: true })
  requesterUnitId: string | null;

  @Column({ name: 'requester_project_id', type: 'uuid', nullable: true })
  requesterProjectId: string | null;

  @ManyToOne('OrgNode', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'requester_unit_id', foreignKeyConstraintName: 'FK_tickets_requester_unit' })
  private readonly requesterUnitFk?: unknown;

  @ManyToOne('Project', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'requester_project_id', foreignKeyConstraintName: 'FK_tickets_requester_project' })
  private readonly requesterProjectFk?: unknown;

  /** 0 normal, 1 urgent. */
  @Column({ type: 'smallint', default: 0 })
  priority: number;

  @Column({ name: 'needed_by', type: 'date' })
  neededBy: string;

  /** Copied from the type when the ticket is created; changing the type later does not move open tickets. */
  @Column({ name: 'assignee_user_id', type: 'uuid', nullable: true })
  assigneeUserId: string | null;

  /** Copied from the type when the ticket is created. Personal tickets are seen only by the sender and the assignee. */
  @Column({ name: 'is_personal', type: 'boolean', default: false })
  isPersonal: boolean;

  /** `open` | `close_requested` | `closed`. */
  @Column({ type: 'varchar', length: 20, default: 'open' })
  status: string;

  /** `confirmed` | `auto` | `not_executed`, set when closed. */
  @Column({ name: 'close_reason', type: 'varchar', length: 20, nullable: true })
  closeReason: string | null;

  @Column({ name: 'first_response_at', type: 'timestamptz', nullable: true })
  firstResponseAt: Date | null;

  @Column({ name: 'close_requested_at', type: 'timestamptz', nullable: true })
  closeRequestedAt: Date | null;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @Column({ name: 'last_activity_at', type: 'timestamptz', default: () => 'now()' })
  lastActivityAt: Date;

  @Column({ name: 'reopen_count', type: 'int', default: 0 })
  reopenCount: number;

  /** When the "stale" notice for the current quiet period was sent. */
  @Column({ name: 'stale_notified_at', type: 'timestamptz', nullable: true })
  staleNotifiedAt: Date | null;

  /** Optimistic concurrency: every change checks and bumps it. */
  @Column({ type: 'int', default: 1 })
  revision: number;

  @ManyToOne('TicketDesk')
  @JoinColumn({ name: 'desk_id', foreignKeyConstraintName: 'FK_tickets_desk' })
  private readonly deskFk?: unknown;

  @ManyToOne('TicketType')
  @JoinColumn({ name: 'type_id', foreignKeyConstraintName: 'FK_tickets_type' })
  private readonly typeFk?: unknown;

  @ManyToOne('User')
  @JoinColumn({ name: 'sender_user_id', foreignKeyConstraintName: 'FK_tickets_sender' })
  private readonly senderFk?: unknown;

  @ManyToOne('User')
  @JoinColumn({ name: 'assignee_user_id', foreignKeyConstraintName: 'FK_tickets_assignee' })
  private readonly assigneeFk?: unknown;
}

/** The timeline of a ticket: replies and every change. */
@Entity('ticket_events')
@Index('IDX_ticket_events_ticket', ['ticketId', 'createdAt'])
export class TicketEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'ticket_id', type: 'uuid' })
  ticketId: string;

  @Column({ type: 'varchar', length: 30 })
  type: string;

  /** Null for the system (automatic closing). */
  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId: string | null;

  @Column({ type: 'text', nullable: true })
  body: string | null;

  /** The first-level reply this reply answers (an answer to an answer is filed under the first one). */
  @Column({ name: 'parent_event_id', type: 'uuid', nullable: true })
  parentEventId: string | null;

  /** Whom this reply answers. */
  @Column({ name: 'reply_to_user_id', type: 'uuid', nullable: true })
  replyToUserId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  /** When the author last changed the text of a reply (null = never). */
  @Column({ name: 'edited_at', type: 'timestamptz', nullable: true })
  editedAt: Date | null;

  /** When the author deleted the reply (null = never): the row stays so the answers under it keep their place; the text and files are cleared (FR-252). */
  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @ManyToOne('Ticket', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id', foreignKeyConstraintName: 'FK_ticket_events_ticket' })
  private readonly ticketFk?: unknown;

  @ManyToOne('TicketEvent', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'parent_event_id', foreignKeyConstraintName: 'FK_ticket_events_parent' })
  private readonly parentFk?: unknown;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reply_to_user_id', foreignKeyConstraintName: 'FK_ticket_events_reply_to' })
  private readonly replyToFk?: unknown;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'actor_user_id', foreignKeyConstraintName: 'FK_ticket_events_actor' })
  private readonly actorFk?: unknown;
}

@Entity('ticket_attachments')
export class TicketAttachment {
  @PrimaryColumn({ name: 'event_id', type: 'uuid' })
  eventId: string;

  @PrimaryColumn({ name: 'file_id', type: 'uuid' })
  fileId: string;

  /** The custom field this file fills (FR-295); null = an ordinary attachment of the event. */
  @Column({ name: 'field_id', type: 'uuid', nullable: true })
  fieldId: string | null;

  @ManyToOne('TicketTypeField')
  @JoinColumn({ name: 'field_id', foreignKeyConstraintName: 'FK_ticket_attachments_field' })
  private readonly fieldFk?: unknown;

  @ManyToOne('TicketEvent', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id', foreignKeyConstraintName: 'FK_ticket_attachments_event' })
  private readonly eventFk?: unknown;

  @ManyToOne('StoredFile')
  @JoinColumn({ name: 'file_id', foreignKeyConstraintName: 'FK_ticket_attachments_file' })
  private readonly fileFk?: unknown;
}

/** The people a reply names with @. They may read and answer the ticket (relation `mentioned`). */
@Entity('ticket_event_mentions')
@Index('IDX_ticket_event_mentions_user', ['userId'])
export class TicketEventMention {
  @PrimaryColumn({ name: 'event_id', type: 'uuid' })
  eventId: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne('TicketEvent', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id', foreignKeyConstraintName: 'FK_ticket_event_mentions_event' })
  private readonly eventFk?: unknown;

  @ManyToOne('User', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'FK_ticket_event_mentions_user' })
  private readonly userFk?: unknown;
}

export const TICKET_ENTITIES = [TicketDesk, TicketType, TicketTypeHandler, TicketTypeField, TicketFieldValue, Ticket, TicketEvent, TicketAttachment, TicketEventMention];
