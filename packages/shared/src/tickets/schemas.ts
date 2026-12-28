import { z } from 'zod';
import { localizedNameSchema } from '../common/localized';
import { paginationQuerySchema, type Paginated } from '../common/pagination';
import type { ReactionSummaryDto } from '../reactions';

export const TICKET_STATUSES = ['open', 'close_requested', 'closed'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_CLOSE_REASONS = ['confirmed', 'auto', 'not_executed'] as const;
export type TicketCloseReason = (typeof TICKET_CLOSE_REASONS)[number];

/** `active` receives tickets; `paused` is shown but disabled; `stopped` is not shown at all. */
export const RECEPTION_STATUSES = ['active', 'paused', 'stopped'] as const;
export type ReceptionStatus = (typeof RECEPTION_STATUSES)[number];

/** Why a desk cannot take a ticket right now (null when it can). */
export const DESK_UNAVAILABLE_REASONS = ['paused', 'not_started', 'no_manager'] as const;
export type DeskUnavailableReason = (typeof DESK_UNAVAILABLE_REASONS)[number];

export const TICKET_EVENT_TYPES = ['created', 'reply', 'close_requested', 'close_declined', 'confirmed', 'auto_closed', 'closed_not_executed', 'reopened', 'reassigned'] as const;
export type TicketEventType = (typeof TICKET_EVENT_TYPES)[number];

/** The entries of a conversation where somebody wrote a message and so may be reacted to: a reply, a request to close, a refusal to close, a closing without execution (FR-206). */
export const TICKET_REACTABLE_EVENTS: readonly TicketEventType[] = ['reply', 'close_requested', 'close_declined', 'closed_not_executed'];

/** Whether an entry takes reactions: one of those kinds, and it carries a message. */
export const isReactableEvent = (event: { type: TicketEventType; body: string | null }): boolean => TICKET_REACTABLE_EVENTS.includes(event.type) && Boolean(event.body?.trim());

export const TICKET_GROUPINGS = ['assignee', 'status', 'desk', 'type'] as const;
export type TicketGrouping = (typeof TICKET_GROUPINGS)[number];

/** mine: sent by me; inbox: for me or my department to handle; team: of the people in my scope (when the view scope reaches further than my own). */
export const TICKET_TABS = ['mine', 'inbox', 'team'] as const;
export type TicketTab = (typeof TICKET_TABS)[number];

/** TKT-000123 */
export const formatTicketNumber = (n: number | string): string => `TKT-${String(n).padStart(6, '0')}`;

export const MAX_TICKET_FILES = 5;
export const MAX_TICKET_TEXT = 5000;
export const FIGURES_WINDOW_DAYS = 30;

/** Every duration is a whole number of days that the desk manager sets, inside these limits. */
export const DESK_LIMITS = {
  defaultDueDays: { min: 1, max: 60 },
  minLeadDays: { min: 0, max: 30 },
  autoCloseDays: { min: 1, max: 30 },
  reopenWindowDays: { min: 1, max: 60 },
  staleAfterDays: { min: 1, max: 90 },
} as const;
export const DESK_DEFAULTS = { defaultDueDays: 3, minLeadDays: 0, autoCloseDays: 4, reopenWindowDays: 7, staleAfterDays: 14 } as const;

const days = (key: keyof typeof DESK_LIMITS) => z.number().int().min(DESK_LIMITS[key].min).max(DESK_LIMITS[key].max);
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();
const fileIds = z.array(z.uuid()).max(MAX_TICKET_FILES).default([]);

// ------------------------------------------------------------------ setup (desk manager / platform manager)

export const ticketDeskSettingsSchema = z.strictObject({
  receptionStatus: z.enum(RECEPTION_STATUSES),
  descriptionAr: optionalText(500),
  descriptionEn: optionalText(500),
  acceptsPersonal: z.boolean(),
  defaultDueDays: days('defaultDueDays'),
  minLeadDays: days('minLeadDays'),
  autoCloseDays: days('autoCloseDays'),
  reopenWindowDays: days('reopenWindowDays'),
  staleAfterDays: days('staleAfterDays'),
});
export type TicketDeskSettingsInput = z.infer<typeof ticketDeskSettingsSchema>;

/** The kinds of a field a ticket type may ask for (FR-295). */
export const TICKET_FIELD_KINDS = ['text', 'long_text', 'choice', 'multi_choice', 'number', 'date', 'yes_no', 'file', 'link'] as const;
export type TicketFieldKind = (typeof TICKET_FIELD_KINDS)[number];
export const CHOICE_FIELD_KINDS: readonly TicketFieldKind[] = ['choice', 'multi_choice'];
/** The kinds a list can be filtered by once their type is chosen. */
export const FILTERABLE_FIELD_KINDS: readonly TicketFieldKind[] = ['choice', 'multi_choice', 'yes_no', 'date'];
export const MAX_TICKET_FIELDS = 20;
export const MAX_FIELD_OPTIONS = 30;

/** Whose name a ticket is raised in (FR-296). */
export const TICKET_REQUESTER_KINDS = ['person', 'unit', 'project'] as const;
export type TicketRequesterKind = (typeof TICKET_REQUESTER_KINDS)[number];

const fieldOptionSchema = z.strictObject({ id: z.string().min(1).max(40), labelAr: z.string().trim().min(1).max(120), labelEn: z.string().trim().min(1).max(120) });
export const ticketTypeFieldSchema = z
  .strictObject({ id: z.uuid().optional(), labelAr: z.string().trim().min(1).max(120), labelEn: z.string().trim().min(1).max(120), kind: z.enum(TICKET_FIELD_KINDS), required: z.boolean().default(false), options: z.array(fieldOptionSchema).max(MAX_FIELD_OPTIONS).default([]) })
  .refine((f) => !CHOICE_FIELD_KINDS.includes(f.kind) || f.options.length > 0, { path: ['options'], message: 'A choice field needs at least one option.' })
  .refine((f) => new Set(f.options.map((o) => o.id)).size === f.options.length, { path: ['options'], message: 'Options must have different ids.' });
export type TicketTypeFieldInput = z.infer<typeof ticketTypeFieldSchema>;

export const ticketTypeInputSchema = z.strictObject({
  ...localizedNameSchema,
  descriptionAr: optionalText(300),
  descriptionEn: optionalText(300),
  /** What the sender must put in a ticket of this type (formatted text, sanitized by the API). */
  instructionsAr: optionalText(5000),
  instructionsEn: optionalText(5000),
  /** The employees (user ids) of the unit who answer tickets of this type; a personal type has exactly one. */
  handlerUserIds: z.array(z.uuid()).max(20).default([]),
  /** Working days; empty = the desk's default. */
  dueDays: days('defaultDueDays').nullable().optional(),
  isPersonal: z.boolean().default(false),
  isActive: z.boolean().default(true),
  /** The type's own fields, in order; omitted = leave them as they are. */
  fields: z.array(ticketTypeFieldSchema).max(MAX_TICKET_FIELDS).optional(),
  /** Whose name its tickets may be raised in; omitted = leave as it is (a new type: the person). */
  requesterKinds: z.array(z.enum(TICKET_REQUESTER_KINDS)).min(1).optional(),
});
export type TicketTypeInput = z.infer<typeof ticketTypeInputSchema>;

// ------------------------------------------------------------------ tickets

/** One value of a custom field: text, number, yes/no, an option id, option ids, or file ids. */
export const ticketFieldValueSchema = z.strictObject({ fieldId: z.uuid(), value: z.union([z.string().max(5000), z.number(), z.boolean(), z.array(z.string().max(100)).max(MAX_FIELD_OPTIONS)]) });
export type TicketFieldValueInput = z.infer<typeof ticketFieldValueSchema>;
export const MAX_URGENT_REASON = 500;

export const createTicketSchema = z.strictObject({
  typeId: z.uuid(),
  /** Why it is urgent: required when the priority is urgent (FR-297). */
  urgentReason: z.string().trim().max(MAX_URGENT_REASON).optional(),
  requesterKind: z.enum(TICKET_REQUESTER_KINDS).optional(),
  requesterUnitId: z.uuid().optional(),
  requesterProjectId: z.uuid().optional(),
  fieldValues: z.array(ticketFieldValueSchema).max(MAX_TICKET_FIELDS).default([]),
  title: z.string().trim().min(1).max(200),
  details: z.string().trim().max(MAX_TICKET_TEXT).default(''),
  /** 1 = urgent. */
  priority: z.union([z.literal(0), z.literal(1)]).meta({ optionLabels: { 0: { ar: 'عادية', en: 'Normal' }, 1: { ar: 'عاجلة', en: 'Urgent' } } }).default(0),
  /** ISO date; empty = today + the type's duration in working days. */
  neededBy: z.iso.date().optional(),
  fileIds,
}).refine((t) => t.priority !== 1 || !!t.urgentReason, { path: ['urgentReason'], message: 'Say why it is urgent.' });
export type CreateTicketInput = z.infer<typeof createTicketSchema>;

/** A reply, or (with `parentEventId`) an answer to one. People are named in the text as `{{mention:<user id>}}` (see `mentionedIn`). */
/** `confirmClose`: the sender of a ticket that waits for their confirmation sends this reply and confirms the closing in the same step (without it, the sender's reply returns the ticket to «open»). */
/** The sender's stars for how the ticket was handled, given when they confirm its closing (FR-251): 1 to 5, optional. */
export const TICKET_RATING_MAX = 5;
export const ticketRatingSchema = z.number().int().min(1).max(TICKET_RATING_MAX);
/** A reply is text, files, or both: the text may be empty only when files go with it. */
export const ticketReplySchema = z
  .strictObject({ body: z.string().trim().max(MAX_TICKET_TEXT), fileIds, parentEventId: z.uuid().optional(), confirmClose: z.boolean().optional(), rating: ticketRatingSchema.optional() })
  .refine((reply) => reply.body.length > 0 || reply.fileIds.length > 0, { path: ['body'], message: 'Write a reply or attach a file.' });
export type TicketReplyInput = z.infer<typeof ticketReplySchema>;

/** The new text of one's own reply (its files stay as they are). Mentions follow the same `{{mention:<user id>}}` rule. */
export const editTicketReplySchema = z.strictObject({ body: z.string().trim().min(1).max(MAX_TICKET_TEXT) });
export type EditTicketReplyInput = z.infer<typeof editTicketReplySchema>;

/** The unit asks to close, or the sender declines the closing, optionally with a message. */
export const ticketMentionablesQuerySchema = z.strictObject({ search: z.string().trim().max(100).optional() });
export type TicketMentionablesQuery = z.infer<typeof ticketMentionablesQuerySchema>;

/** The unit gives the ticket to another employee (inside the reach of the person's reassign key). */
export const reassignTicketSchema = z.strictObject({ assigneeUserId: z.uuid(), reason: z.string().trim().max(500).optional() });
export type ReassignTicketInput = z.infer<typeof reassignTicketSchema>;

/** The head picks one of the handlers named on the ticket's type to answer a ticket nobody has taken. */
export const chooseHandlerSchema = z.strictObject({ handlerUserId: z.uuid() });
export type ChooseHandlerInput = z.infer<typeof chooseHandlerSchema>;

export const ticketActionSchema = z.strictObject({ message: z.string().trim().max(MAX_TICKET_TEXT).optional() });
export type TicketActionInput = z.infer<typeof ticketActionSchema>;

/** Confirming the closing: the optional message and the optional stars (FR-251). */
export const ticketConfirmCloseSchema = ticketActionSchema.extend({ rating: ticketRatingSchema.optional() });
export type TicketConfirmCloseInput = z.infer<typeof ticketConfirmCloseSchema>;

/** How the ticket lists are ordered: by the last activity (the default) or by when the ticket was sent. */
export const TICKET_SORT_KEYS = ['activity', 'created'] as const;
export type TicketSortKey = (typeof TICKET_SORT_KEYS)[number];

export const ticketsQuerySchema = paginationQuerySchema.extend({
  tab: z.enum(TICKET_TABS).default('mine'),
  deskId: z.uuid().optional(),
  typeId: z.uuid().optional(),
  assigneeId: z.uuid().optional(),
  /** `not_closed` = open and waiting for confirmation. */
  status: z.enum([...TICKET_STATUSES, 'not_closed']).optional(),
  /** Comma-separated `<field id>:<value>` pairs: the tickets whose custom fields hold those values (FR-295). */
  field: z.string().max(1000).optional(),
  /** `true` keeps only the tickets assigned to the viewer (FR-293). */
  assignedToMe: z.stringbool().optional(),
  groupBy: z.enum(TICKET_GROUPINGS).optional(),
  sort: z.enum(TICKET_SORT_KEYS).default('activity'),
  /** `desc` = the newest first. */
  dir: z.enum(['asc', 'desc']).default('desc'),
  /** Adds each ticket's text to the rows (the export asks for it; the table and the board do not). */
  withDetails: z.stringbool().optional(),
  /** `true` lists the viewer's archive (their archived closed tickets) instead of their active tickets (FR-233). */
  archived: z.stringbool().optional(),
});
export type TicketsQuery = z.infer<typeof ticketsQuerySchema>;

/** «Archive the closed ones»: the same tab and filters the list shows (the closed tickets among them are archived for the person only). */
export const archiveClosedSchema = z.strictObject({
  tab: z.enum(TICKET_TABS).default('mine'),
  deskId: z.uuid().optional(),
  typeId: z.uuid().optional(),
  assigneeId: z.uuid().optional(),
  search: z.string().trim().max(100).optional(),
  /** Only these tickets (the ones ticked in the list or on the board); the closed ones among them are archived. */
  ids: z.array(z.uuid()).min(1).max(100).optional(),
});
export type ArchiveClosedInput = z.infer<typeof archiveClosedSchema>;
export interface ArchiveClosedResultDto {
  archived: number;
}

/** After how many days a closed ticket leaves everyone's lists on its own (FR-233); the platform's one number. */
export const TICKET_ARCHIVE_DAYS = { min: 1, max: 365, default: 30 } as const;
export const ticketArchiveSettingsSchema = z.strictObject({ archiveAfterDays: z.int().min(TICKET_ARCHIVE_DAYS.min).max(TICKET_ARCHIVE_DAYS.max) });
export type TicketArchiveSettingsInput = z.infer<typeof ticketArchiveSettingsSchema>;
export interface TicketArchiveSettingsDto extends TicketArchiveSettingsInput {
  /** The longest reopen window of any department: the number cannot be lower, or a ticket that can still be reopened would be hidden. */
  minDays: number;
}

export const ticketFiguresQuerySchema = z.strictObject({ deskId: z.uuid().optional(), userId: z.uuid().optional() });
export const ticketFiguresReportQuerySchema = ticketFiguresQuerySchema.extend({ lang: z.enum(['ar', 'en']).default('ar') });
export type TicketFiguresReportQuery = z.infer<typeof ticketFiguresReportQuerySchema>;
export type TicketFiguresQuery = z.infer<typeof ticketFiguresQuerySchema>;

// ------------------------------------------------------------------ read models

export interface PersonRefDto {
  id: string;
  name: string;
}

export interface TicketTypeFieldDto {
  id: string;
  labelAr: string;
  labelEn: string;
  kind: TicketFieldKind;
  required: boolean;
  options: { id: string; labelAr: string; labelEn: string }[];
  /** Some ticket holds a value of it, so its kind no longer changes. */
  used?: boolean;
}

/** A filled custom field as the ticket shows it: `value` is what was stored, files are listed apart. */
export interface TicketFieldValueDto {
  fieldId: string;
  labelAr: string;
  labelEn: string;
  kind: TicketFieldKind;
  value: string | number | boolean | string[];
  /** The labels of the chosen options (choice kinds). */
  optionLabels: { ar: string; en: string }[];
  files: { id: string; name: string; contentType: string; size: number }[];
}

export interface TicketRequesterDto {
  kind: TicketRequesterKind;
  /** The unit or project the ticket is raised for (empty for a person). */
  nameAr: string;
  nameEn: string;
}

export interface TicketTypeDto {
  fields: TicketTypeFieldDto[];
  requesterKinds: TicketRequesterKind[];
  id: string;
  deskId: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  instructionsAr: string | null;
  instructionsEn: string | null;
  handlers: PersonRefDto[];
  /** Null = the desk's default. */
  dueDays: number | null;
  isPersonal: boolean;
  isActive: boolean;
}

export interface TicketDeskSettingsDto {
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

/** An organization department that can be set up as a ticket desk. */
export interface TicketDeskDto {
  /** The department (organization node) id. */
  orgNodeId: string;
  /** The unit above, or null at the top of the structure. */
  parentId: string | null;
  companyId: string;
  companyNameAr: string;
  companyNameEn: string;
  nameAr: string;
  nameEn: string;
  pathAr: string;
  pathEn: string;
  startDate: string;
  manager: PersonRefDto | null;
  settings: TicketDeskSettingsDto;
  types: TicketTypeDto[];
}

export interface CatalogTypeDto {
  fields: TicketTypeFieldDto[];
  requesterKinds: TicketRequesterKind[];
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  /** Formatted text (already sanitized) telling the sender what to put in the ticket. */
  instructionsAr: string | null;
  instructionsEn: string | null;
  isPersonal: boolean;
  /** Working days the unit usually needs. */
  dueDays: number;
  /** Who answers tickets of this type (active ones). */
  handlers: PersonRefDto[];
  /** Personal types of a desk that cannot take them are listed as unavailable. */
  available: boolean;
}

export interface CatalogDeskDto {
  deskId: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  /** Null when tickets can be sent to this desk now. */
  unavailableReason: DeskUnavailableReason | null;
  minLeadDays: number;
  types: CatalogTypeDto[];
}

export interface TicketCatalogDto {
  desks: CatalogDeskDto[];
  /** What the viewer may raise a ticket in the name of: their unit and those above it, and their projects. */
  requesters: { units: { id: string; nameAr: string; nameEn: string }[]; projects: { id: string; name: string }[] };
  /** Today, so the form and the server agree on "today" when computing dates. */
  today: string;
}

export interface TicketListItemDto {
  /** Whose name the ticket was raised in. */
  requester: TicketRequesterDto;
  /** The filled custom fields as text (only with `withDetails`, for the export). */
  fieldsText?: { ar: string; en: string };
  id: string;
  number: number;
  title: string;
  status: TicketStatus;
  closeReason: TicketCloseReason | null;
  priority: 0 | 1;
  neededBy: string;
  isPersonal: boolean;
  deskId: string;
  deskNameAr: string;
  deskNameEn: string;
  typeId: string;
  typeNameAr: string;
  typeNameEn: string;
  sender: PersonRefDto;
  assignee: PersonRefDto | null;
  createdAt: string;
  lastActivityAt: string;
  /** Needed-by date passed and not closed. */
  overdue: boolean;
  /** Open with no activity for the desk's stale period. */
  stale: boolean;
  /** Nobody from the unit has answered yet. */
  isNew: boolean;
  /** The ticket's text; only when the list was asked `withDetails`. */
  details?: string;
  /** On the rows of the list: the viewer may delete this ticket (their key reaches its department, or they sent it and hold the key). */
  canDelete?: boolean;
  /** The viewer's archive key reaches this ticket: it can be archived (when closed) or, in their archive, restored (FR-245). */
  canArchive?: boolean;
  /** «Solve with Claude» may be started on this ticket now: the viewer holds the key, the fix is on, the ticket is an open problem report with no active run (FR-247). Absent when the viewer lacks the key. */
  canFix?: boolean;
}

export interface TicketAttachmentDto {
  fileId: string;
  originalName: string;
  contentType: string;
  size: number;
}

export interface TicketEventDto {
  id: string;
  type: TicketEventType;
  actor: PersonRefDto | null;
  body: string | null;
  /** The first-level reply this one answers (null for a first-level entry). */
  parentId: string | null;
  /** The person this reply answers (for a `reassigned` entry: the new assignee). */
  replyTo: PersonRefDto | null;
  mentions: PersonRefDto[];
  attachments: TicketAttachmentDto[];
  createdAt: string;
  /** The author changed the text after sending it (the screen shows «edited» next to the time). */
  isEdited: boolean;
  /** This person may change this reply now: their own, within the edit window, the ticket takes replies, and they hold the key. */
  mayEdit: boolean;
  /** The reactions on this reply (only replies carry any). */
  reactions: ReactionSummaryDto[];
  /** The picture of whoever wrote it (their employee photo), when they have one (FR-253). */
  actorPhotoUrl: string | null;
  /** The author deleted this reply: its text and files are gone, its place stays so the answers under it stay (FR-252). */
  isDeleted: boolean;
  /** This person may delete this reply now: their own, and the ticket takes replies, and they hold the key. */
  mayDelete: boolean;
}

/** What the sender gave a closed ticket and what the person it went to has on average (FR-251). `ratedUser` is null when it went to the department only. */
export interface TicketRatingDto {
  stars: number;
  ratedUser: PersonRefDto | null;
  /** The average stars of everything rated for the same person (or, with no person, for the same department), one decimal. */
  average: number;
  count: number;
}

/** How a person is related to a ticket: sender, assignee, manager of its desk, handler through the reply scope (`desk`), in sight through the view scope (`team`), or named with @ in a reply (`mentioned`: reads and answers, nothing more). */
export type TicketRelation = 'sender' | 'assignee' | 'manager' | 'desk' | 'team' | 'mentioned';

export type TicketReassignBlock = 'closed' | 'personal' | 'forbidden';

/** What this person may do with the ticket right now (the server decides; the screen only shows it). */
export interface TicketAbilitiesDto {
  reply: boolean;
  requestClose: boolean;
  closeWithoutExecution: boolean;
  confirmClose: boolean;
  declineClose: boolean;
  reopen: boolean;
  /** The unit side may hand an open ticket to someone else inside the reach of its reassign key. */
  reassign: boolean;
  /** Why a holder of the reassign key on the unit side cannot hand this ticket over (FR-294). */
  /** The unit side of a ticket that is not personal sees its tasks, and may add one (FR-298). */
  viewTasks?: boolean;
  createTask?: boolean;
  reassignBlocked?: TicketReassignBlock;
  /** A ticket of a type with several handlers that nobody has taken: the unit's head picks who answers it. */
  chooseHandler: boolean;
  /** The viewer's `tickets.delete` reaches the ticket's department. */
  delete: boolean;
}

export interface TicketDto extends TicketListItemDto {
  urgentReason: string | null;
  requester: TicketRequesterDto;
  fieldValues: TicketFieldValueDto[];
  details: string;
  /** Who answers it while nobody has taken it: the handlers of its type (empty once it has an assignee, and for a personal ticket). */
  handlers: PersonRefDto[];
  relations: TicketRelation[];
  abilities: TicketAbilitiesDto;
  events: TicketEventDto[];
  /** Days left of the reopen window for a closed ticket (null when not applicable or over). */
  reopenDaysLeft: number | null;
  closeRequestedAt: string | null;
  closedAt: string | null;
  /** The ticket is in this viewer's archive now (FR-233). */
  archived: boolean;
  /** The sender's stars, for those who may see them (the sender and the unit side holding `tickets.rating_view`); null when none was given (FR-251). */
  rating: TicketRatingDto | null;
}

export interface TicketsPageDto extends Paginated<TicketListItemDto> {
  /** Server-side grouping order of the page, when `groupBy` was asked for. */
  groupBy: TicketGrouping | null;
}

/** A custom field the list of its type can be filtered by. */
export type FilterableTicketField = Pick<TicketTypeFieldDto, 'id' | 'labelAr' | 'labelEn' | 'kind' | 'options'>;

export interface TicketFilterOptionsDto {
  desks: { id: string; nameAr: string; nameEn: string }[];
  types: { id: string; deskId: string; nameAr: string; nameEn: string; fields?: FilterableTicketField[] }[];
  assignees: PersonRefDto[];
  /** The inbox tab is offered to those who are assignees or desk managers, or whose reply scope reaches departments. */
  hasInbox: boolean;
  /** The team tab is offered to those whose view scope reaches further than their own tickets. */
  hasTeam: boolean;
  /** The inbox tickets assigned to the viewer that are not closed (FR-293). */
  assignedToMe: number;
}

/** Which department a breakdown row belongs to (the page shows it as a column when every department is chosen). */
export interface FiguresDeskRef {
  deskId: string;
  deskNameAr: string;
  deskNameEn: string;
}

/** The senders' stars on the tickets closed in the window (FR-302): the shares are of the rated ones only. */
export interface FiguresRatings {
  closed: number;
  rated: number;
  /** One decimal; null when nothing was rated. */
  average: number | null;
  /** 4 and 5 stars. */
  positive: number;
  /** 3 stars. */
  neutral: number;
  /** 1 and 2 stars. */
  negative: number;
}

/** The percentage of the rated tickets, rounded; null when none was rated. */
export const ratingShare = (part: number, rated: number): number | null => (rated === 0 ? null : Math.round((part / rated) * 100));

/** The figures of the chosen department, or the sum of all of them when none is chosen. */
export interface TicketFiguresBlockDto {
  needsAttention: TicketListItemDto[];
  openNow: number;
  incoming: number;
  /** Average hours from arrival to first answer; null without data. */
  avgFirstResponseHours: number | null;
  avgResolutionHours: number | null;
  outcomes: { confirmed: number; auto: number; notExecuted: number; reopened: number };
  /** Tickets of personal types are counted here only, never listed. */
  personalCount: number;
  byType: (FiguresDeskRef & { typeId: string; nameAr: string; nameEn: string; count: number })[];
  byAssignee: (FiguresDeskRef & { userId: string | null; name: string | null; open: number; closed: number; avgFirstResponseHours: number | null })[];
  /** Time logged on the tasks of these tickets inside the window (a chosen person: their own time). */
  taskMinutes: number;
  ratings: FiguresRatings;
  ratingsByAssignee: (FiguresRatings & { userId: string | null; name: string | null })[];
  /** Filled when every department is chosen. */
  ratingsByDesk: (FiguresRatings & FiguresDeskRef)[];
  /** The chosen person's tickets (open, or with activity in the window); never personal ones. Empty without a person. */
  personTickets: TicketListItemDto[];
}

export interface TicketFiguresDto {
  windowDays: number;
  /** Every department the person may see (the choices of the filter). */
  /** With the unit above, for the searchable tree of units. */
  desks: { id: string; parentId: string | null; nameAr: string; nameEn: string }[];
  /** `all`: the figures add up every department; `desk`: one department. */
  scope: 'all' | 'desk';
  figures: TicketFiguresBlockDto;
  /** The people who are assignees in the chosen departments (the person drop-down). */
  people: { id: string; name: string }[];
}
