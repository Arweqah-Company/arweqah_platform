// How the workflow reads a pull request's checks and review comments (plan section 3: «the gate»). Pure: the cli feeds it what `gh` answered.
export const CODERABBIT = 'coderabbitai';
export const POLL_MS = 30_000;
export const HEARTBEAT_MS = 5 * 60_000;
export const TIMEOUT_MS = 45 * 60_000;
export const NO_CHECKS_GRACE_MS = 2 * 60_000;

/** `gh pr checks --json name,bucket,link` -> 'pass' | 'fail' | 'pending'. A pull request with no check at all (CI skips documents-only changes) passes after a grace period. */
export function evaluateChecks(checks, waitedMs) {
  if (!checks.length) return waitedMs >= NO_CHECKS_GRACE_MS ? 'pass' : 'pending';
  if (checks.some((c) => c.bucket === 'fail' || c.bucket === 'cancel')) return 'fail';
  if (checks.some((c) => c.bucket === 'pending')) return 'pending';
  return 'pass';
}

export const failedChecks = (checks) => checks.filter((c) => c.bucket === 'fail' || c.bucket === 'cancel');

/** The run number inside a check's link (`…/actions/runs/123/job/456`), or null. */
export function runIdOfLink(link) {
  return /\/actions\/runs\/(\d+)/.exec(String(link ?? ''))?.[1] ?? null;
}

/** Review threads (GraphQL) -> the CodeRabbit comments still open that we have not answered. */
export function openReviewComments(threads, repliedIds = []) {
  return threads
    .filter((t) => !t.isResolved && !t.isOutdated)
    .map((t) => t.comments?.nodes?.[0])
    .filter((c) => c && String(c.author?.login ?? '').toLowerCase().startsWith(CODERABBIT) && !repliedIds.includes(c.databaseId))
    .map((c) => ({ id: c.databaseId, path: c.path ?? '', line: c.line ?? null, body: String(c.body ?? '').slice(0, 1500) }));
}

/** What to do after the checks ended: pass; or a fix round (if one is left); or stop. */
export function nextStep({ verdict, openComments, round, lastRound }) {
  if (verdict === 'pending') return 'wait';
  const needsFix = verdict === 'fail' || openComments.length > 0;
  if (!needsFix) return 'pass';
  return round < lastRound ? 'fix' : 'stop';
}

export function tail(text, lines = 120, chars = 6000) {
  return String(text).split('\n').slice(-lines).join('\n').slice(-chars);
}
