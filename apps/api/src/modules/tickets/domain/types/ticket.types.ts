import type { FilterableTicketField } from '@arweqah-platform/shared';
import type { TicketFieldKind, TicketRequesterKind, TicketTypeFieldInput } from '@arweqah-platform/shared';
import type { ReceptionStatus, TicketCloseReason, TicketFiguresBlockDto, TicketEventType, TicketGrouping, TicketSortKey, TicketStatus, TicketTab } from '@arweqah-platform/shared';

/** The settings of one desk as stored. */
export interface DeskRecord {
  orgNodeId: string;
  receptionStatus: ReceptionStatus;
  descriptionAr: string | null;
  descriptionEn: string | null;
  acceptsPersonal: boolean;
  defaultDueDays: number;
  minLeadDays: number;
  autoCloseDays: number;
  reopenWindowDays: number;
  staleAfterDays: number;
}

export type DeskSettingsValues = Omit<DeskRecord, 'orgNodeId'>;

export interface TypeRecord {
  id: string;
  deskId: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  instructionsAr: string | null;
  instructionsEn: string | null;
  /** The people who answer tickets of this type (employees of the unit). */
  handlers: { id: string; name: string }[];
  dueDays: number | null;
  isPersonal: boolean;
  isActive: boolean;
  fields: FieldDefinition[];
  requesterKinds: TicketRequesterKind[];
}

/** A custom field of a ticket type (FR-295). */
export interface FieldDefinition {
  id: string;
  labelAr: string;
  labelEn: string;
  kind: TicketFieldKind;
  required: boolean;
  options: { id: string; labelAr: string; labelEn: string }[];
}

/** A filled field as it is stored: the value, and the labels of the chosen options. */
export interface StoredFieldValue {
  v: string | number | boolean | string[];
  labels?: { ar: string; en: string }[];
}

export interface FieldValueRow {
  ticketId: string;
  fieldId: string;
  labelAr: string;
  labelEn: string;
  kind: TicketFieldKind;
  value: StoredFieldValue;
}

export type TypeValues = Omit<TypeRecord, 'id' | 'deskId' | 'handlers' | 'fields' | 'requesterKinds'> & {
  handlerUserIds: string[];
  /** Omitted = leave the fields as they are. */
  fields?: TicketTypeFieldInput[];
  requesterKinds?: TicketRequesterKind[];
};

/** What a person may raise a ticket in the name of. */
export interface RequesterChoices {
  units: { id: string; nameAr: string; nameEn: string }[];
  projects: { id: string; name: string }[];
}

/** A department of the organization, with what the ticket rules need to know about it. */
/** Which tickets the figures are about: these desks, and one assignee when a person is chosen (null = everyone). */
export interface FiguresFilter {
  deskIds: string[];
  userId: string | null;
}

/** Stars of the closed tickets of one desk and one assignee. */
export interface RatingRow {
  deskId: string;
  userId: string | null;
  name: string | null;
  closed: number;
  rated: number;
  stars: number;
  positive: number;
  neutral: number;
  negative: number;
}

export interface DepartmentFacts {
  orgNodeId: string;
  /** The unit above, or null at the top of the structure. */
  parentId: string | null;
  companyId: string;
  /** ISO date. */
  startDate: string;
  managerUserId: string | null;
  managerName: string | null;
  /** User ids of the active managers of this unit and of every unit above it (they reach it as the leader of what contains it). */
  managersAbove: string[];
}

export interface PersonRecord {
  id: string;
  name: string;
}

/** A ticket with the names and the desk settings the rules and screens need. */
export interface TicketRow {
  urgentReason: string | null;
  requesterKind: TicketRequesterKind;
  requesterNameAr: string | null;
  requesterNameEn: string | null;
  /** The manager of the unit or project the ticket is raised for: acts like its sender. */
  requesterLeadUserId: string | null;
  id: string;
  number: number;
  senderUserId: string;
  senderName: string;
  deskId: string;
  typeId: string;
  typeNameAr: string;
  typeNameEn: string;
  title: string;
  details: string;
  priority: 0 | 1;
  neededBy: string;
  assigneeUserId: string | null;
  assigneeName: string | null;
  isPersonal: boolean;
  status: TicketStatus;
  closeReason: TicketCloseReason | null;
  firstResponseAt: Date | null;
  closeRequestedAt: Date | null;
  closedAt: Date | null;
  lastActivityAt: Date;
  reopenCount: number;
  staleNotifiedAt: Date | null;
  revision: number;
  createdAt: Date;
  deskManagerUserId: string | null;
  /** Where the sender, the assignee and the desk sit in the organization (for the scopes of the view and reply permissions). */
  senderNodeId: string | null;
  senderCompanyId: string | null;
  assigneeNodeId: string | null;
  assigneeCompanyId: string | null;
  deskCompanyId: string;
  deskStaleAfterDays: number;
  deskReopenWindowDays: number;
  deskAutoCloseDays: number;
  /** The people named with @ in the replies of this ticket (they may read and answer it). */
  mentionedUserIds: string[];
  /** The handlers of the ticket's type: they read and answer it like its assignee. */
  typeHandlerUserIds: string[];
}

export interface NewTicket {
  senderUserId: string;
  deskId: string;
  typeId: string;
  title: string;
  details: string;
  priority: 0 | 1;
  neededBy: string;
  assigneeUserId: string | null;
  isPersonal: boolean;
  urgentReason: string | null;
  requesterKind: TicketRequesterKind;
  requesterUnitId: string | null;
  requesterProjectId: string | null;
}

export interface NewEvent {
  ticketId: string;
  type: TicketEventType;
  actorUserId: string | null;
  body: string | null;
  fileIds: string[];
  /** Files that fill a custom field, kept with it. */
  fieldFiles?: { fieldId: string; fileId: string }[];
  parentEventId?: string | null;
  replyToUserId?: string | null;
  mentionIds?: string[];
}

export interface TicketEventRow {
  id: string;
  type: TicketEventType;
  actorUserId: string | null;
  actorName: string | null;
  body: string | null;
  parentEventId: string | null;
  replyToUserId: string | null;
  replyToName: string | null;
  createdAt: Date;
  editedAt: Date | null;
  deletedAt: Date | null;
  /** The author's employee picture (the `files` id behind it) and the employee id the picture is served under. */
  actorEmployeeId: string | null;
  actorPhotoFileId: string | null;
}

/** A reply as the edit needs it: who wrote it, when, and what it says. */
export interface ReplyRecord {
  id: string;
  actorUserId: string | null;
  createdAt: Date;
}

/** The new text of a reply with the people it names now. */
export interface ReplyEdit {
  body: string;
  editedAt: Date;
  mentionIds: string[];
}

export interface MentionRow {
  eventId: string;
  userId: string;
  name: string;
}

export interface AttachmentRow {
  eventId: string;
  fileId: string;
  fieldId: string | null;
  originalName: string;
  contentType: string;
  size: number;
}

/** Changes applied together with a revision check. */
export interface TicketPatch {
  status?: TicketStatus;
  closeReason?: TicketCloseReason | null;
  firstResponseAt?: Date;
  closeRequestedAt?: Date | null;
  closedAt?: Date | null;
  lastActivityAt?: Date;
  reopenCountIncrement?: boolean;
  assigneeUserId?: string;
  /** Hides the ticket from everyone (the delete button): set once, never cleared by the screens. */
  deletedAt?: Date;
}

/** Where a permission reaches (the same shape as the access module's, kept here so the domain imports nothing from outside). */
export type ViewerScope = { kind: 'none' } | { kind: 'nodes'; ids: readonly string[] } | { kind: 'company'; companyId: string } | { kind: 'all' };

/** One key's reach over tickets: held at all (`own` is the narrowest: the tickets the person sent or handles) and the people it adds. */
/** Where the new assignee of a ticket must sit: a company, and either departments (null = any) or one unit and everything below it. */
export interface ReassignReach {
  companyId: string;
  nodeIds: readonly string[] | null;
  unitId: string | null;
}

export interface ArchiveReach {
  held: boolean;
  people: ViewerScope;
}

/** Who is looking: the person, how far their view permission reaches, and which departments they may handle. */
export interface TicketViewer {
  userId: string;
  /** Whether the person's role has the two comment keys (the reply button on a reply, and @). */
  canAnswerReply: boolean;
  canMention: boolean;
  /** Whether the person's role has the key to edit their own reply. */
  canEditReply: boolean;
  /** Whether the person holds the key to delete their own reply (FR-252), to give stars when confirming a closing and to see the stars (FR-251). */
  canDeleteReply: boolean;
  canRate: boolean;
  canViewRating: boolean;
  /** Whether the person's role has the key to confirm a closing (it lets the sender's reply confirm it too). */
  canConfirmClose: boolean;
  /** Whether the person's role has the key to export the ticket list (it lets the list carry each ticket's text). */
  canExport: boolean;
  /** Whether the person's role has the key to open their archive of tickets. */
  canArchiveView: boolean;
  /** Whether the person holds the key to start «Solve with Claude» (the list then marks the rows it may be started on). */
  canFix: boolean;
  /** How far the archive and restore keys reach (FR-245): the person's own tickets, or also those of the people in the scope. */
  archive: ArchiveReach;
  restore: ArchiveReach;
  view: ViewerScope;
  handle: ViewerScope;
  /** The departments whose tickets the person may hand to someone else, and (the same scope) the people they may hand them to. */
  reassign: ViewerScope;
  /** Holds the reassign key at any scope: `own` lets the assignee hand their ticket to a colleague of its unit (FR-294). */
  reassignHeld: boolean;
  createTask: ViewerScope;
  createTaskHeld: boolean;
  /** The departments whose tickets the person may give to one of the handlers of the ticket's type. */
  chooseHandler: ViewerScope;
  /** The departments whose tickets the person may delete (hide). */
  delete: ViewerScope;
  /** Holds the delete key at any scope (`own` is the narrowest): the person may delete the tickets they sent themselves, whichever department got them. */
  deleteOwn: boolean;
}

export interface TicketListFilters {
  /** `<field id>:<value>` pairs. */
  fields?: string[];
  viewer: TicketViewer;
  tab: TicketTab;
  deskId?: string;
  typeId?: string;
  assigneeId?: string;
  status?: TicketStatus | 'not_closed';
  /** Only the tickets assigned to the viewer. */
  assignedToMe?: boolean;
  search?: string;
  /** Which part of the person's tickets: the archive or the rest, and the platform's days for a closed ticket to leave the lists (FR-233). */
  archive: { archived: boolean; afterDays: number };
  /** Only these tickets. */
  ids?: string[];
  /** Only the tickets this key reaches (the bulk archive: the person's own, and the people of the key's scope). */
  reach?: ArchiveReach;
  groupBy?: TicketGrouping;
  sort: TicketSortKey;
  dir: 'asc' | 'desc';
  page: number;
  pageSize: number;
}

export interface FilterOptionsRows {
  desks: string[];
  types: { id: string; deskId: string; nameAr: string; nameEn: string; fields?: FilterableTicketField[] }[];
  assignees: PersonRecord[];
  hasInbox: boolean;
  hasTeam: boolean;
  assignedToMe: number;
}

/** Figures of some desks added together over a window of days: the shared figures without the department names and the list. */
export type DeskFigureRows = Omit<TicketFiguresBlockDto, 'needsAttention' | 'byType' | 'byAssignee' | 'taskMinutes' | 'ratings' | 'ratingsByAssignee' | 'ratingsByDesk' | 'personTickets'> & {
  byType: Omit<TicketFiguresBlockDto['byType'][number], 'deskNameAr' | 'deskNameEn'>[];
  byAssignee: Omit<TicketFiguresBlockDto['byAssignee'][number], 'deskNameAr' | 'deskNameEn'>[];
};
