import { createHmac, timingSafeEqual } from 'node:crypto';
import { PROBLEM_FIX_ACTIVE_STATUSES, PROBLEM_FIX_RUN_HOURS, PROBLEM_FIX_STAGES, type ProblemFixMode, type ProblemFixOutcome, type ProblemFixResultInput, type ProblemFixStage, type ProblemFixStatus } from '@arweqah-platform/shared';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';

const HOUR_MS = 3_600_000;
const RIYADH_OFFSET = '+03:00';

/** The proof the workflow sends: a keyed hash of the run's number with the secret both sides hold. It never travels as a workflow input, so GitHub's run page never shows it. */
export function fixToken(secret: string, runId: string): string {
  return createHmac('sha256', secret).update(`problem-fix:${runId}`).digest('hex');
}

/** Compares in constant time; a missing or wrong-length token is simply false. */
export function tokenMatches(secret: string, runId: string, given: string | undefined): boolean {
  if (!given) return false;
  const expected = Buffer.from(fixToken(secret, runId));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export const isActiveStatus = (status: ProblemFixStatus): boolean => (PROBLEM_FIX_ACTIVE_STATUSES as readonly string[]).includes(status);

/** Why this ticket cannot be fixed now (the same answer for its page and for the list's row icon): its type is not one the fix is set for (`not_a_report`, the wire code kept), not open, or a run already active. */
export function ticketReason(ticket: { typeId: string; status: string }, selectedTypeIds: readonly string[], hasActiveRun: boolean): 'not_a_report' | 'closed' | 'active' | null {
  if (!selectedTypeIds.includes(ticket.typeId)) return 'not_a_report';
  if (ticket.status !== 'open') return 'closed';
  return hasActiveRun ? 'active' : null;
}

export function expiryOf(start: Date): Date {
  return new Date(start.getTime() + PROBLEM_FIX_RUN_HOURS * HOUR_MS);
}

/** The start of today in Riyadh: the daily limit counts from it. */
export function riyadhDayStart(now: Date): Date {
  return new Date(`${todayInRiyadh(now)}T00:00:00${RIYADH_OFFSET}`);
}

/** Merging into `main` is allowed only where the server says so (production); elsewhere the most is `dev_only`. */
export function effectiveMode(mode: ProblemFixMode, liveAllowed: boolean): ProblemFixMode {
  return mode === 'dev_and_live' && !liveAllowed ? 'dev_only' : mode;
}

const STAGE_RANK: Record<string, number> = Object.fromEntries(PROBLEM_FIX_STAGES.map((s, i) => [s, i + 1]));
const START_RANK = 0;

/** A report moves a run forward only: from a stage to a later one, and from `dispatched` to any stage (the first report may be later than `fixing`). */
export function canAdvance(current: ProblemFixStatus, stage: ProblemFixStage): boolean {
  if (!isActiveStatus(current)) return false;
  const from = STAGE_RANK[current] ?? START_RANK;
  return (STAGE_RANK[stage] ?? START_RANK) >= from;
}

/** Which stages a mode may reach (a `dry_run` never reports a merge). */
export function stageAllowed(mode: ProblemFixMode, stage: ProblemFixStage): boolean {
  if (mode === 'dry_run') return stage === 'fixing' || stage === 'dev_pr_open';
  if (mode === 'dev_only') return stage !== 'live_pr_open' && stage !== 'live_merged';
  return true;
}

/** The last status of a run from what the workflow answered. */
export function finalStatus(result: Pick<ProblemFixResultInput, 'outcome' | 'liveDeployFailed'>): ProblemFixStatus {
  const byOutcome: Record<ProblemFixOutcome, ProblemFixStatus> = { code_fix: 'completed', no_code: 'completed', needs_human: 'needs_human', failed: 'failed' };
  return result.liveDeployFailed && result.outcome === 'code_fix' ? 'live_deploy_failed' : byOutcome[result.outcome];
}

/** Whether the ticket gets the answer and the request to close: a finished fix or an explanation, not a run that stopped. */
export function asksToClose(status: ProblemFixStatus, outcome: ProblemFixOutcome): boolean {
  return status === 'completed' && (outcome === 'code_fix' || outcome === 'no_code');
}

const URL_PATTERN = /\b(?:https?:\/\/|www\.)\S+/gi;
const FENCE_PATTERN = /```[\s\S]*?```/g;
// eslint-disable-next-line no-control-regex
const CONTROL_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const MARKUP_PATTERN = /[<>]/g;

/** What the employee reads: no links, no code blocks, no markup, no control characters, cut to the limit. */
export function cleanComment(text: string, max: number): string {
  return text.replace(FENCE_PATTERN, ' ').replace(URL_PATTERN, ' ').replace(MARKUP_PATTERN, ' ').replace(CONTROL_PATTERN, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
}

/** The comment as written on the ticket: a fixed first line that says who asked and that Claude helped, then the cleaned text. */
export function ticketComment(clean: string, starterName: string): string {
  return `كُتب بمساعدة Claude بطلب من ${starterName}\n\n${clean}`.trim();
}
