import { z } from 'zod';

/** How far a fix goes: stop after opening the pull request, merge into `dev` (staging), or also into `main` (production). */
export const PROBLEM_FIX_MODES = ['dry_run', 'dev_only', 'dev_and_live'] as const;
export type ProblemFixMode = (typeof PROBLEM_FIX_MODES)[number];

/** The steps the workflow reports, in order; a report never goes backwards. */
export const PROBLEM_FIX_STAGES = ['fixing', 'dev_pr_open', 'dev_merged', 'live_pr_open', 'live_merged'] as const;
export type ProblemFixStage = (typeof PROBLEM_FIX_STAGES)[number];

export const PROBLEM_FIX_ACTIVE_STATUSES = ['queued', 'dispatched', ...PROBLEM_FIX_STAGES] as const;
export const PROBLEM_FIX_FINAL_STATUSES = ['completed', 'completed_with_warning', 'needs_human', 'live_deploy_failed', 'failed', 'cancelled'] as const;
export const PROBLEM_FIX_STATUSES = [...PROBLEM_FIX_ACTIVE_STATUSES, ...PROBLEM_FIX_FINAL_STATUSES] as const;
export type ProblemFixStatus = (typeof PROBLEM_FIX_STATUSES)[number];

/** What the workflow found: a code fix, a problem that is not in the code (the answer goes to the employee), or it could not finish. */
export const PROBLEM_FIX_OUTCOMES = ['code_fix', 'no_code', 'needs_human', 'failed'] as const;
export type ProblemFixOutcome = (typeof PROBLEM_FIX_OUTCOMES)[number];

/** The most ticket types the fix may be set for. */
export const PROBLEM_FIX_MAX_TYPES = 50;

export const PROBLEM_FIX_LIMITS = {
  maxRunsPerDay: { default: 5, min: 1, max: 50 },
  maxFiles: { default: 15, min: 1, max: 50 },
  maxLines: { default: 400, min: 20, max: 2000 },
} as const;

/** How long a run may stay active; after it the workflow's token no longer works and the run is closed as failed. */
export const PROBLEM_FIX_RUN_HOURS = 6;
export const MAX_FIX_COMMENT = 4000;

/** The settings of the automatic fixing (Settings → Problem reports → automatic fix). */
export const problemFixSettingsSchema = z.strictObject({
  enabled: z.boolean(),
  mode: z.enum(PROBLEM_FIX_MODES),
  maxRunsPerDay: z.number().int().min(PROBLEM_FIX_LIMITS.maxRunsPerDay.min).max(PROBLEM_FIX_LIMITS.maxRunsPerDay.max),
  maxFiles: z.number().int().min(PROBLEM_FIX_LIMITS.maxFiles.min).max(PROBLEM_FIX_LIMITS.maxFiles.max),
  maxLines: z.number().int().min(PROBLEM_FIX_LIMITS.maxLines.min).max(PROBLEM_FIX_LIMITS.maxLines.max),
  /** The ticket types «Solve with Claude» is offered on (any open ticket of one of them; none selected = nowhere). */
  ticketTypeIds: z.array(z.uuid().transform((id) => id.toLowerCase())).max(PROBLEM_FIX_MAX_TYPES).refine((ids) => new Set(ids).size === ids.length, 'Duplicate ticket types'),
});
export type ProblemFixSettingsInput = z.infer<typeof problemFixSettingsSchema>;
export type ProblemFixSettingsDto = ProblemFixSettingsInput;

/** What the workflow reports while it works. `githubRunId` (first report) lets the platform stop the run. */
export const problemFixProgressSchema = z.strictObject({
  stage: z.enum(PROBLEM_FIX_STAGES),
  githubRunId: z.number().int().positive().optional(),
  prNumber: z.number().int().positive().optional(),
  prUrl: z.url().max(300).optional(),
});
export type ProblemFixProgressInput = z.infer<typeof problemFixProgressSchema>;

/** The workflow's last word, sent once. */
export const problemFixResultSchema = z.strictObject({
  outcome: z.enum(PROBLEM_FIX_OUTCOMES),
  /** What the employee reads: plain Arabic, no links, no code. */
  comment: z.string().trim().max(MAX_FIX_COMMENT).default(''),
  devPrNumber: z.number().int().positive().optional(),
  devPrUrl: z.url().max(300).optional(),
  livePrNumber: z.number().int().positive().optional(),
  livePrUrl: z.url().max(300).optional(),
  /** The path of the run's entry in `docs/problem-fixes/entries`. */
  logEntry: z.string().trim().max(300).optional(),
  /** Why it stopped (`needs_human`, `failed`): shown to the administrator only. */
  error: z.string().trim().max(1000).optional(),
  /** The merge into `main` happened but the production deploy failed. */
  liveDeployFailed: z.boolean().default(false),
});
export type ProblemFixResultInput = z.infer<typeof problemFixResultSchema>;

/** What the workflow reads to know the problem: the ticket's own text (the screen's details are in it), never the screenshot or the sender's name. */
export interface ProblemFixBriefDto {
  runId: string;
  ticketNumber: number;
  title: string;
  details: string;
  mode: ProblemFixMode;
  maxFiles: number;
  maxLines: number;
  /** The ticket's type name (Arabic and English), so the fix knows what kind of request it is. */
  ticketType: string;
  /** A problem report (the details carry the screen's diagnostics) or an ordinary ticket (no diagnostics). */
  isReport: boolean;
  /** The latest replies on the ticket, newest first: text only, no names, no files. Untrusted data like the rest. */
  comments: string[];
}

/** A ticket type the administrator may pick for the fix (the settings page's list). */
export interface ProblemFixTypeOptionDto {
  id: string;
  nameAr: string;
  nameEn: string;
  deskNameAr: string;
  deskNameEn: string;
  isActive: boolean;
}

/** What the brief carries of a ticket's conversation. */
export const PROBLEM_FIX_BRIEF_COMMENTS = { count: 20, length: 1000 } as const;

/** The workflow's answer to each report: `continue: false` = the administrator stopped the run, so the workflow must stop. */
export interface ProblemFixAckDto {
  continue: boolean;
}

export interface ProblemFixRunDto {
  id: string;
  ticketId: string;
  mode: ProblemFixMode;
  status: ProblemFixStatus;
  startedById: string;
  startedByName: string;
  startedAt: string;
  finishedAt: string | null;
  devPrNumber: number | null;
  devPrUrl: string | null;
  livePrNumber: number | null;
  livePrUrl: string | null;
  outcome: ProblemFixOutcome | null;
  comment: string | null;
  logEntry: string | null;
  error: string | null;
}

/** For one ticket: may the button show, why not, the run now active and the earlier ones. */
export interface ProblemFixTicketDto {
  available: boolean;
  /** Why the button is off (for the person who may press it). */
  reason: 'off' | 'not_configured' | 'not_a_report' | 'closed' | 'active' | null;
  mode: ProblemFixMode;
  active: ProblemFixRunDto | null;
  runs: ProblemFixRunDto[];
}
