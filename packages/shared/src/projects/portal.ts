import { z } from 'zod';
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
export const PORTAL_TABS = ['requests', 'plan', 'payments', 'files'] as const;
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
  actions: { id: string; action: string; side: 'owner' | 'team'; step: string | null; at: string }[];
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

export interface PortalFilesDto {
  entries: { id: string; docCode: string; kind: 'file' | 'link'; name: string; size: number | null; contentType: string | null; url: string | null; addedAt: string }[];
}
