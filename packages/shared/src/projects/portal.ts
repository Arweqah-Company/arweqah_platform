import { z } from 'zod';
import type { ReportDetailDto } from './reports';
import type { ProjectRequestType } from './requests';

/** The owner party's sign-in: the e-mail and the password the project manager gave them. */
export const portalLoginSchema = z.strictObject({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});
export type PortalLoginInput = z.infer<typeof portalLoginSchema>;

/** Who is signed in to the owner link and what the header shows. `preview` is true when the team looks at the portal as a person of the owner party. */
export interface PortalMeDto {
  person: { name: string; email: string };
  project: { name: string; client: string | null };
  preview: boolean;
}

/** A tab of the portal; one that has nothing shared is left out. */
export const PORTAL_TABS = ['requests', 'plan', 'payments', 'files', 'risks', 'targets', 'reports', 'chats', 'decisions'] as const;
export type PortalTab = (typeof PORTAL_TABS)[number];

/** What the project manager shares with the owner party, as the portal draws it. Nothing internal (margin, budget, internal names, computed-status reasons) is ever part of these shapes. */
export interface PortalRequestRowDto {
  id: string;
  seq: number;
  type: ProjectRequestType;
  title: string;
  dueAt: string;
  /** `owner` while the owner party holds the step, `team` while the team does, null when it is finished or cancelled. */
  holder: 'owner' | 'team' | null;
  cancelled: boolean;
  /** New for this person: not opened yet, or the team answered, moved it or wrote since they opened it. */
  unread: boolean;
}

/** A person of the owner party the team may look at the portal as. */
export interface PortalPreviewPersonDto {
  id: string;
  name: string;
}

export interface PortalSummaryDto {
  project: { name: string; client: string | null; startDate: string | null; endDate: string | null };
  /** The plan's overall progress; null while the plan is not shared. */
  progress: number | null;
  tabs: PortalTab[];
  allowRequests: boolean;
  /** Shared requests whose step is with the owner party. */
  waiting: PortalRequestRowDto[];
  /** The last five things that happened on what is shared. */
  updates: { kind: 'request'; title: string; action: string; at: string }[];
  /** What falls within the next 30 days: plan items ending and payments due. */
  upcoming: { kind: 'plan' | 'payment'; name: string; date: string }[];
}

export interface PortalPlanRowDto {
  id: string;
  wbs: string;
  level: number;
  name: string;
  leaf: boolean;
  start: string | null;
  end: string | null;
  progress: number;
  status: 'not_started' | 'in_progress' | 'done' | 'late' | null;
  milestone: boolean;
}

export interface PortalPlanDto {
  today: string;
  rows: PortalPlanRowDto[];
}

export interface PortalRequestDto extends PortalRequestRowDto {
  priority: string;
  description: string;
  step: number;
  files: { id: string; name: string; size: number | null; contentType: string | null }[];
  actions: { id: string; action: string; side: 'owner' | 'team'; step: string | null; /** The team recorded this for the owner party; how the answer reached them. */ recordedVia: string | null; at: string }[];
}

export interface PortalChangeDto {
  id: string;
  seq: number;
  title: string;
  requestedOn: string;
  valueImpact: number | null;
  durationImpact: number;
  description: string;
  status: 'sent' | 'approved' | 'rejected';
  deliverables: { code: string; name: string }[];
  decidedAt: string | null;
}

export interface PortalPaymentsDto {
  contractValue: number | null;
  currentValue: number | null;
  payments: { id: string; name: string; percent: number; amount: number | null; dueOn: string | null; status: 'paid' | 'late' | 'pending' }[];
  changes: PortalChangeDto[];
}

/** A risk the team switched «shows to the owner party» on (open ones only): what it is, how serious, its category. Never the mitigation plan or who owns it inside the team. */
export interface PortalRisksDto {
  rows: { id: string; title: string; severity: number; grade: 'high' | 'medium' | 'low'; category: string }[];
}

/** The targets of the project, read only (when the manager shares the section). */
export interface PortalTargetsDto {
  rows: { id: string; name: string; kind: 'main' | 'support'; indicator: string; unit: string; targetValue: number; achieved: number; percent: number }[];
}

/** The status reports the team issued and shared (newest first), each as the owner party's copy: no costs or lessons, no internal gap against plan, only the shared risks. */
export interface PortalReportsDto {
  rows: ReportDetailDto[];
}

/** The reply of the owner party to a decision: accept, reject or comment, with a note (required unless accepting). It is final. */
export const PORTAL_DECISION_ANSWERS = ['accept', 'reject', 'comment'] as const;
export const portalDecisionReplySchema = z.strictObject({ answer: z.enum(PORTAL_DECISION_ANSWERS), note: z.string().trim().max(1000).default('') }).refine((v) => v.answer === 'accept' || v.note.length >= 3, { path: ['note'], message: 'A note is required' });
export type PortalDecisionReplyInput = z.infer<typeof portalDecisionReplySchema>;

/** The decisions the team asked the owner party to answer, with the answer once given. */
export interface PortalDecisionsDto {
  rows: { id: string; title: string; details: string; recordedOn: string; reply: { answer: (typeof PORTAL_DECISION_ANSWERS)[number]; note: string; at: string } | null }[];
}

export interface PortalFilesDto {
  entries: { id: string; docCode: string; kind: 'file' | 'link'; name: string; size: number | null; contentType: string | null; url: string | null; addedAt: string }[];
}

/** What the owner party does, as it is recorded (who, when, from where) in the project's log and in the portal's own action table. */
export const PORTAL_ACTIONS = ['request_created', 'request_step', 'request_rejected', 'change_accepted', 'change_rejected', 'change_commented', 'request_message', 'decision_accepted', 'decision_rejected', 'decision_commented', 'chat_reply'] as const;
export type PortalAction = (typeof PORTAL_ACTIONS)[number];

/** The reason for a rejection or a comment: required, so the team knows what to answer. */
export const portalReasonSchema = z.strictObject({ reason: z.string().trim().min(3).max(1000) });
export type PortalReasonInput = z.infer<typeof portalReasonSchema>;

/** A request the owner party starts (only while the manager allows it): the kind, a title, what they need and when. It is shared with the team at once. */
export const portalCreateRequestSchema = z.strictObject({
  type: z.enum(['approval', 'info']),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(4000).nullish().transform((v) => v ?? ''),
  dueAt: z.iso.datetime({ offset: true }).nullish().transform((v) => v ?? null),
});
export type PortalCreateRequestInput = z.infer<typeof portalCreateRequestSchema>;

/** A message of a request's conversation, as the owner party reads it: the author (the team's person or the owner party's own), no files, no likes. */
export interface PortalMessageDto {
  id: string;
  parentId: string | null;
  authorNameAr: string;
  authorNameEn: string;
  side: 'team' | 'owner';
  /** Written by the team for the owner party (a phone call, a meeting). */
  recordedByTeam: boolean;
  body: string;
  deleted: boolean;
  createdAt: string;
  files: { id: string; name: string; size: number | null; contentType: string | null }[];
  /** Written by the person looking. */
  mine: boolean;
}

/** What the owner party writes in a request's conversation: a text (at most 2000 characters) and/or up to five files (sent together as multipart), optionally an answer to another message. */
export const portalMessageSchema = z.strictObject({
  body: z.string().trim().max(2000).nullish().transform((v) => v ?? ''),
  parentId: z.uuid().nullish().transform((v) => v ?? null),
});
export type PortalMessageInput = z.infer<typeof portalMessageSchema>;

/** The answer of the owner party to a shared message of the project's conversation: a text only. */
export const portalChatReplySchema = z.strictObject({ body: z.string().trim().min(1).max(4000) });
export type PortalChatReplyInput = z.infer<typeof portalChatReplySchema>;

/** What the team did on a shared request that the owner party is told about by e-mail (when the project's link has «notify by e-mail» on). */
export const OWNER_UPDATE_KINDS = ['created', 'shared', 'advanced', 'cancelled', 'attached', 'due_changed', 'message', 'recorded'] as const;
export type OwnerUpdateKind = (typeof OWNER_UPDATE_KINDS)[number];
/** The message the team's side puts on the bus for the owner party's update e-mail. */
export const PROJECT_OWNER_UPDATE_TOPIC = 'projects.owner_update';
export type OwnerUpdateMessage = { projectId: string; requestId: string; kind: OwnerUpdateKind };

/** The message the portal puts on the bus after an action of the owner party, for the team's notice. */
export const PROJECT_PORTAL_ACTION_TOPIC = 'projects.portal_action';

/** A message of the team that the team marked «visible to the client», with the thread it belongs to: the project's conversation, or an item of the records tab when that item is shared. No files and no internal thread titles. */
export interface PortalChatMessageDto {
  id: string;
  /** The reply it answers, when that message is shared too. */
  parentId: string | null;
  /** The project's own conversation (`project`) or one shared item of the records tab (`record`). */
  thread: { kind: 'project' | 'record'; title: string | null };
  author: string;
  /** Who wrote it: the team, or a person of the owner party (an answer from the portal). */
  side: 'team' | 'owner';
  /** An answer written by the person looking. */
  mine: boolean;
  /** Mentions are shown as the person's name. */
  body: string;
  createdAt: string;
}

export interface PortalChatsDto {
  rows: PortalChatMessageDto[];
}
