import { z } from 'zod';

export const PROJECT_REQUEST_TYPES = ['approval', 'info'] as const;
export type ProjectRequestType = (typeof PROJECT_REQUEST_TYPES)[number];
/** Who started the request: the team (a request to the owner party) or the owner party (from its own link). Only `team` is created until the owner portal exists. */
export const PROJECT_REQUEST_ORIGINS = ['team', 'owner'] as const;
export type ProjectRequestOrigin = (typeof PROJECT_REQUEST_ORIGINS)[number];
export const PROJECT_REQUEST_PRIORITIES = ['high', 'medium', 'low', 'none'] as const;
export type ProjectRequestPriority = (typeof PROJECT_REQUEST_PRIORITIES)[number];
export type ProjectRequestSide = 'team' | 'owner';

/** The steps of each kind of request, with who holds the request at each one (null = finished). The last step is «done». */
export interface ProjectRequestStepDef {
  key: 'in_progress' | 'approval' | 'new' | 'confirm' | 'awaiting_approval' | 'done';
  holder: ProjectRequestSide | null;
}

const FLOWS: Record<ProjectRequestOrigin, Record<ProjectRequestType, readonly ProjectRequestStepDef[]>> = {
  team: {
    approval: [{ key: 'in_progress', holder: 'team' }, { key: 'approval', holder: 'owner' }, { key: 'done', holder: null }],
    info: [{ key: 'new', holder: 'owner' }, { key: 'in_progress', holder: 'owner' }, { key: 'confirm', holder: 'team' }, { key: 'done', holder: null }],
  },
  owner: {
    approval: [{ key: 'awaiting_approval', holder: 'team' }, { key: 'done', holder: null }],
    info: [{ key: 'new', holder: 'team' }, { key: 'in_progress', holder: 'team' }, { key: 'confirm', holder: 'owner' }, { key: 'done', holder: null }],
  },
};

export const projectRequestFlow = (origin: ProjectRequestOrigin, type: ProjectRequestType): readonly ProjectRequestStepDef[] => FLOWS[origin][type];

/** The columns of the board: new, in progress, waiting for approval or confirmation, done. */
export const PROJECT_REQUEST_COLUMNS = ['new', 'in_progress', 'waiting', 'done'] as const;
export type ProjectRequestColumn = (typeof PROJECT_REQUEST_COLUMNS)[number];

/** Where a request sits on the board: done and cancelled in the last column; a request from the owner party: approval in «waiting», information by its step; from the team: approval «in progress» then «waiting», information by its step. */
export function projectRequestColumn(r: { origin: ProjectRequestOrigin; type: ProjectRequestType; step: number; cancelled: boolean }): ProjectRequestColumn {
  const last = projectRequestFlow(r.origin, r.type).length - 1;
  if (r.cancelled || r.step >= last) return 'done';
  const index = r.origin === 'owner' ? (r.type === 'approval' ? 2 : Math.min(r.step, 2)) : r.type === 'approval' ? r.step + 1 : Math.min(r.step, 2);
  return PROJECT_REQUEST_COLUMNS[index] as ProjectRequestColumn;
}

const dueAt = z.iso.datetime({ offset: true });

/** A new request from the team: kind, priority (medium by default), title, description, due date and time, whether the owner party sees it, and files already uploaded (by their ids). */
export const createProjectRequestSchema = z.strictObject({
  type: z.enum(PROJECT_REQUEST_TYPES),
  priority: z.enum(PROJECT_REQUEST_PRIORITIES).default('medium'),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).nullish().transform((v) => v ?? ''),
  dueAt,
  sharedWithOwner: z.boolean().default(true),
  fileIds: z.array(z.uuid()).max(10).default([]),
});
export type ProjectCreateRequestInput = z.infer<typeof createProjectRequestSchema>;

/** Editing what the team wrote: title, description, priority (the kind and the due date have their own paths). */
export const updateProjectRequestSchema = z.strictObject({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).nullish().transform((v) => v ?? ''),
  priority: z.enum(PROJECT_REQUEST_PRIORITIES),
});
export type ProjectUpdateRequestInput = z.infer<typeof updateProjectRequestSchema>;

/** A new due date and time, with the reason (required). */
export const changeRequestDueSchema = z.strictObject({ dueAt, reason: z.string().trim().min(3).max(500) });
export type ProjectChangeDueInput = z.infer<typeof changeRequestDueSchema>;

/** How the owner party's answer reached the team when the team records it for them. */
export const REQUEST_REPLY_CHANNELS = ['phone', 'meeting', 'message', 'other'] as const;
export type RequestReplyChannel = (typeof REQUEST_REPLY_CHANNELS)[number];

/** The owner party's answer recorded by the team while there is no owner portal: accept (moves the step) or reject / ask for changes (a reason is required and the step stays). */
export const respondProjectRequestSchema = z
  .strictObject({ decision: z.enum(['accept', 'reject']), via: z.enum(REQUEST_REPLY_CHANNELS), note: z.string().trim().max(1000).nullish().transform((v) => v ?? '') })
  .superRefine((v, ctx) => {
    if (v.decision === 'reject' && v.note.length < 3) ctx.addIssue({ code: 'custom', path: ['note'], message: 'A reason is required' });
  });
export type ProjectRespondRequestInput = z.infer<typeof respondProjectRequestSchema>;

export const shareProjectRequestSchema = z.strictObject({ shared: z.boolean() });
export const assignProjectRequestSchema = z.strictObject({ assigneeUserId: z.uuid().nullable() });
export const cancelProjectRequestSchema = z.strictObject({ reason: z.string().trim().max(500).nullish().transform((v) => v ?? '') });
export const attachProjectRequestFileSchema = z.strictObject({ fileId: z.uuid() });

export interface ProjectRequestPersonDto {
  userId: string;
  nameAr: string;
  nameEn: string;
}

export interface ProjectRequestFileDto {
  id: string;
  name: string;
  size: number | null;
  contentType: string | null;
  addedAt: string;
}

/** One line of the action log of a request: what was done (a code the screen translates), by whom, on which side, and when. */
export interface ProjectRequestActionDto {
  id: string;
  action: 'created' | 'advanced' | 'responded' | 'rejected' | 'due_changed' | 'edited' | 'cancelled' | 'shared' | 'unshared' | 'assigned' | 'attached';
  params: Record<string, string>;
  side: ProjectRequestSide;
  actor: ProjectRequestPersonDto | null;
  at: string;
}

export interface ProjectRequestDto {
  id: string;
  /** The number inside the project (shown as «ط-001»). */
  seq: number;
  type: ProjectRequestType;
  origin: ProjectRequestOrigin;
  priority: ProjectRequestPriority;
  title: string;
  description: string;
  dueAt: string;
  dueReason: string;
  step: number;
  cancelled: boolean;
  /** Who holds the request now; null when it is done or cancelled. */
  holder: ProjectRequestSide | null;
  sharedWithOwner: boolean;
  /** A rejection the owner party sent (recorded by the team) that the team has not answered yet. */
  rejectedByOwner: boolean;
  assignee: ProjectRequestPersonDto | null;
  createdBy: ProjectRequestPersonDto | null;
  createdAt: string;
  files: ProjectRequestFileDto[];
  actions: ProjectRequestActionDto[];
}

/** The request number as people read it: ط-001. */
export const projectRequestCode = (seq: number): string => `ط-${String(seq).padStart(3, '0')}`;

/** A message in the conversation of a request: text and/or files (at most five), optionally a reply to another message. */
export const createRequestMessageSchema = z
  .strictObject({
    body: z.string().trim().max(4000).nullish().transform((v) => v ?? ''),
    parentId: z.uuid().nullish().transform((v) => v ?? null),
    fileIds: z.array(z.uuid()).max(5).default([]),
    /** The team writes what the owner party said (a phone call, a meeting): it shows as the owner party's, marked as recorded by the writer. */
    onBehalf: z.boolean().default(false),
  })
  .refine((v) => v.body.length > 0 || v.fileIds.length > 0, { message: 'A message needs a text or a file', path: ['body'] });
export type ProjectCreateRequestMessageInput = z.infer<typeof createRequestMessageSchema>;

export const updateRequestMessageSchema = z.strictObject({ body: z.string().trim().min(1).max(4000) });
export const likeRequestMessageSchema = z.strictObject({ liked: z.boolean() });

export interface ProjectRequestMessageFileDto {
  id: string;
  name: string;
  size: number | null;
  contentType: string | null;
}

/** One message. A deleted one keeps its place (it may have replies) with no text and no files. */
export interface ProjectRequestMessageDto {
  id: string;
  parentId: string | null;
  author: ProjectRequestPersonDto | null;
  /** For a message of the owner party that the team wrote for them: who wrote it. */
  recordedBy: ProjectRequestPersonDto | null;
  side: ProjectRequestSide;
  body: string;
  edited: boolean;
  deleted: boolean;
  createdAt: string;
  files: ProjectRequestMessageFileDto[];
  likes: number;
  liked: boolean;
  /** Written by the caller: only these can be edited. */
  mine: boolean;
}
