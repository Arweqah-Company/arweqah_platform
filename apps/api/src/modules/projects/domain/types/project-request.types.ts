import type { ProjectRequestOrigin, ProjectRequestPriority, ProjectRequestType } from '@arweqah-platform/shared';

export interface RequestActionView {
  id: string;
  action: string;
  params: Record<string, string>;
  side: 'team' | 'owner';
  actorUserId: string | null;
  at: Date;
}

export interface RequestFileView {
  id: string;
  fileId: string;
  name: string;
  addedAt: Date;
}

/** A request as stored, with its action log and its files. */
export interface RequestView {
  id: string;
  projectId: string;
  seq: number;
  type: ProjectRequestType;
  origin: ProjectRequestOrigin;
  priority: ProjectRequestPriority;
  title: string;
  description: string;
  dueAt: Date;
  dueReason: string;
  step: number;
  cancelled: boolean;
  sharedWithOwner: boolean;
  rejectedByOwner: boolean;
  assigneeUserId: string | null;
  createdBy: string | null;
  createdAt: Date;
  actions: RequestActionView[];
  files: RequestFileView[];
}

export interface RequestWrite {
  type: ProjectRequestType;
  origin: ProjectRequestOrigin;
  priority: ProjectRequestPriority;
  title: string;
  description: string;
  dueAt: Date;
  sharedWithOwner: boolean;
  createdBy: string | null;
}

/** What changes on a request after it was created. */
export type RequestPatch = Partial<Pick<RequestView, 'title' | 'description' | 'priority' | 'dueAt' | 'dueReason' | 'step' | 'cancelled' | 'sharedWithOwner' | 'rejectedByOwner' | 'assigneeUserId'>> & Partial<Pick<RequestNotices, 'remindedAt' | 'dueDayNotifiedAt' | 'overdueNotifiedAt'>>;

/** When each notice about the due date was sent (null = not yet). */
export interface RequestNotices {
  remindedAt: Date | null;
  dueDayNotifiedAt: Date | null;
  overdueNotifiedAt: Date | null;
}

/** An open request read for the due-date notices, with who hears about it. */
export interface RequestNoticeTarget extends RequestNotices {
  id: string;
  projectId: string;
  seq: number;
  title: string;
  origin: RequestView['origin'];
  type: RequestView['type'];
  step: number;
  cancelled: boolean;
  dueAt: Date;
  createdBy: string | null;
  assigneeUserId: string | null;
}

export interface RequestActionWrite {
  action: string;
  params: Record<string, string>;
  side: 'team' | 'owner';
  actorUserId: string | null;
}
