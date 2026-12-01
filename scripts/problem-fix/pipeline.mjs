// The steps of .github/workflows/problem-fix.yml (plan section 3). Each exported function is one step: it reads .problem-fix/state.json, does its part,
// saves the state and sets the step's outputs. A step that finds the run halted does nothing, so the workflow needs few conditions.
// Claude never pushes or merges: it edits files and writes outcome.json; everything that touches GitHub happens here, after the guards.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ENTRIES_DIR, LOG_FILE, TRAILER, entryPath, renderEntry, run8Of, ticketLabel } from './entry.mjs';
import { HEARTBEAT_MS, POLL_MS, TIMEOUT_MS, evaluateChecks, failedChecks, nextStep, openReviewComments, runIdOfLink, tail } from './gate.mjs';
import { checkChanges, checkTexts, fillPlaceholder, markFor, parseAddedLines, parseNumstat, sensitiveOf } from './guard.mjs';
import { buildLog, readEntries } from './log.mjs';
import { prBody, publicText, validateOutcome, validateRound } from './outcome.mjs';
import { PlatformError, createPlatform, resultBody } from './platform.mjs';
import { loadState, readJson, saveState, setOutputs, writeJson } from './state.mjs';

const BOT_NAME = 'Solve with Claude workflow';
const BOT_EMAIL = 'problem-fix@users.noreply.github.com';
const DEPLOY_TIMEOUT_MS = 40 * 60_000;
const LAST_FIX_GATE = 3;
const sleepFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createContext({ root = process.cwd(), env = process.env, sh, platform, now = () => new Date(), sleep = sleepFor, log = console.log } = {}) {
  return { root, env, sh, now, sleep, log, platform: platform ?? (() => createPlatform({ runId: env.RUN_ID, platformUrl: env.PLATFORM_URL, secret: env.PROBLEM_FIX_CALLBACK_SECRET })) };
}

const repoOf = (ctx) => ctx.env.GITHUB_REPOSITORY;
const entryOf = (state) => entryPath({ moment: new Date(state.startedAt), ticketNumber: state.ticketNumber, runId: state.runId });
const runInfo = (state) => ({ runId: state.runId, ticketNumber: state.ticketNumber, mode: state.mode, moment: new Date(state.startedAt) });
const limitsOf = (state) => ({ maxFiles: state.maxFiles, maxLines: state.maxLines });

function needState(ctx) {
  const state = loadState(ctx.root);
  if (!state) throw new Error('There is no state: the brief step did not run');
  return state;
}

/** Whether a step should work: the run is not halted, and (for the fix steps) the result is a code fix with a pull request. */
const working = (state, { fix = true } = {}) => !state.halted && (!fix || state.path === 'fix');

function finish(ctx, state, step, outputs = {}) {
  state.lastStep = step;
  saveState(ctx.root, state);
  setOutputs(ctx.env, { go: String(!state.halted), ...outputs });
}

// ---------------------------------------------------------------- the platform

/** Tells the platform where the run stands (and learns whether the owner stopped it). A stop halts everything after it. */
async function report(ctx, state, body) {
  const answer = await ctx.platform().progress(body);
  if (answer?.continue === false) {
    state.halted = 'stopped';
    ctx.log('The owner stopped the run: nothing more will be merged.');
    return false;
  }
  if (body.stage) state.stage = body.stage;
  return true;
}

// ---------------------------------------------------------------- brief

/** Reads the problem from the platform into .problem-fix/brief.json (for Claude) and says «fixing». The text itself is never printed. */
export async function brief(ctx) {
  const platform = ctx.platform();
  let data;
  try {
    data = await platform.brief();
  } catch (error) {
    if (error instanceof PlatformError && error.status === 409) {
      ctx.log('The run is not active any more (stopped or finished): nothing to do.');
      saveState(ctx.root, { runId: ctx.env.RUN_ID, halted: 'stopped', lastStep: 'brief' });
      setOutputs(ctx.env, { go: 'false', mode: '' });
      return;
    }
    throw error;
  }
  const state = {
    runId: data.runId,
    run8: run8Of(data.runId),
    ticketNumber: data.ticketNumber,
    ticketLabel: ticketLabel(data.ticketNumber),
    mode: data.mode,
    maxFiles: data.maxFiles,
    maxLines: data.maxLines,
    startedAt: ctx.now().toISOString(),
    sensitive: sensitiveOf({ ...data, isReport: data.isReport !== false }),
    halted: null,
    path: null,
    gate: 'pending',
    round: 1,
    repliedIds: [],
    stage: 'dispatched',
    entryMerged: false,
    final: null,
  };
  writeJson(ctx.root, 'brief.json', { ticketNumber: data.ticketNumber, title: data.title, details: data.details, ticketType: data.ticketType ?? '', isReport: data.isReport !== false, comments: Array.isArray(data.comments) ? data.comments : [], mode: data.mode, maxFiles: data.maxFiles, maxLines: data.maxLines, entryPath: entryOf(state), mark: markFor({ ticketNumber: state.ticketNumber, runId: state.runId, pr: null }), run8: state.run8, ticketLabel: state.ticketLabel });
  await report(ctx, state, { stage: 'fixing', githubRunId: Number(ctx.env.GITHUB_RUN_ID) || undefined });
  ctx.log(`Run ${state.run8}: ticket ${state.ticketLabel}, mode ${state.mode}.`);
  finish(ctx, state, 'brief', { mode: state.mode });
}

// ---------------------------------------------------------------- outcome and guard

function setFinal(state, final) {
  state.final = { comment: '', ...final };
}

/** The fix cannot go on: the pull request (if any) is closed, the reason is kept for the record, and only the log entry is left to write. */
async function stopFix(ctx, state, { outcome, reason, fields }) {
  if (state.prNumber && !state.entryMerged) ctx.sh.gh(['pr', 'close', String(state.prNumber), '--repo', repoOf(ctx), '--comment', 'Closed by the Solve-with-Claude workflow: the fix did not pass its checks. See the log entry of the run.'], { allowFail: true });
  setFinal(state, { outcome, error: reason, devPrNumber: state.prNumber, devPrUrl: state.prUrl });
  state.entryFields = fields ?? state.entryFields ?? { title: 'Problem report' };
  state.path = 'docs';
  state.halted = 'fix-stopped';
  ctx.log(`The fix stopped: ${reason}`);
}

function discardChanges(ctx) {
  ctx.sh.git(['reset', '-q', '--hard', 'HEAD']);
  ctx.sh.git(['clean', '-fdq']);
}

function writeEntryAndLog(ctx, state, { outcome, devPr, reason }) {
  const run = runInfo(state);
  const text = renderEntry({ run, fields: state.entryFields, outcome, devPr, reason });
  mkdirSync(dirname(join(ctx.root, entryOf(state))), { recursive: true });
  writeFileSync(join(ctx.root, entryOf(state)), text);
  refreshLog(ctx);
}

function refreshLog(ctx) {
  mkdirSync(dirname(join(ctx.root, LOG_FILE)), { recursive: true });
  writeFileSync(join(ctx.root, LOG_FILE), buildLog(readEntries(ctx.root).entries));
}

function changes(ctx, base) {
  const { git } = ctx.sh;
  const diffArgs = ['-c', 'core.quotepath=false', 'diff', '--cached', '--no-renames', base];
  return { files: parseNumstat(git([...diffArgs, '--numstat']).stdout), addedLines: parseAddedLines(git([...diffArgs, '-U0']).stdout) };
}

function guardFix(ctx, state, base, texts = []) {
  const { files, addedLines } = changes(ctx, base);
  return checkChanges({ kind: 'fix', files, addedLines, limits: limitsOf(state), run: runInfo(state), texts, sensitive: state.sensitive });
}

/** After Claude: read outcome.json; a code fix is staged, rendered into its entry, and checked by the guard; anything else only needs its log entry. */
export async function prepare(ctx) {
  const state = needState(ctx);
  if (state.halted) return finish(ctx, state, 'prepare', { path: '' });
  const checked = validateOutcome(readJson(ctx.root, 'outcome.json'));
  if (!checked.ok) {
    state.entryFields = { title: 'Problem report (no valid result)' };
    const reason = ctx.env.CLAUDE_STEP_OUTCOME === 'failure'
      ? 'The Claude call failed before it fixed anything (the API key, the balance or the model): the error type is in the step «Explain a failed Claude call» of the run.'
      : `The fixing step did not produce a valid result: ${checked.reasons.join('; ')}`;
    await stopFix(ctx, state, { outcome: 'failed', reason });
    return finish(ctx, state, 'prepare', { path: state.path });
  }
  const outcome = checked.value;
  state.outcome = outcome;
  state.entryFields = outcome;
  if (outcome.kind === 'needs_human') await stopFix(ctx, state, { outcome: 'needs_human', reason: outcome.reason });
  else if (outcome.kind === 'no_code') {
    discardChanges(ctx);
    state.path = 'docs';
    setFinal(state, { outcome: 'no_code', comment: outcome.commentAr });
  } else await prepareFix(ctx, state, outcome);
  return finish(ctx, state, 'prepare', { path: state.path ?? '' });
}

async function prepareFix(ctx, state, outcome) {
  if (!ctx.sh.git(['status', '--porcelain']).stdout.trim()) return stopFix(ctx, state, { outcome: 'needs_human', reason: 'The result says a code fix but no file changed' });
  writeEntryAndLog(ctx, state, { outcome: 'code_fix', devPr: '<x>' });
  ctx.sh.git(['add', '-A']);
  const verdict = guardFix(ctx, state, 'HEAD', [{ label: 'the summary of the result', text: `${outcome.title}\n${outcome.summary}` }]);
  if (!verdict.ok) {
    discardChanges(ctx);
    return stopFix(ctx, state, { outcome: 'needs_human', reason: `The guard refused the change: ${verdict.reasons.join('; ')}` });
  }
  state.path = 'fix';
  return undefined;
}

// ---------------------------------------------------------------- the fix's pull request

function configureBot(ctx) {
  ctx.sh.git(['config', 'user.name', BOT_NAME]);
  ctx.sh.git(['config', 'user.email', BOT_EMAIL]);
}

const commitMessage = (state, subject, extra = '') => `${subject}\n\n${extra ? `${extra}\n\n` : ''}${TRAILER}: ${state.runId}`;
const prTitle = (state, suffix = '') => `fix(problem-fix): ${publicText(state.outcome.title, 100)} (${state.ticketLabel})${suffix}`;

function prNumberOf(url) {
  const n = /\/pull\/(\d+)/.exec(url)?.[1];
  if (!n) throw new Error('GitHub did not answer with a pull request address');
  return Number(n);
}

function createPr(ctx, { base, branch, title, body }) {
  const url = ctx.sh.gh(['pr', 'create', '--repo', repoOf(ctx), '--base', base, '--head', branch, '--title', title, '--body-file', '-'], { input: body }).stdout.trim().split('\n').pop();
  return { number: prNumberOf(url), url };
}

/** Puts the pull request's number where the placeholder was (the entry's header and the marks), then commits that on the branch. */
function fillPrNumber(ctx, state, number, base) {
  const files = ctx.sh.git(['diff', '--name-only', `${base}...HEAD`]).stdout.split('\n').filter((f) => /\.md$/.test(f));
  let touched = false;
  for (const f of files) {
    const path = join(ctx.root, f);
    const text = readFileSync(path, 'utf8');
    const next = fillPlaceholder(text, number);
    if (next !== text) {
      writeFileSync(path, next);
      touched = true;
    }
  }
  if (!touched) return;
  refreshLog(ctx);
  ctx.sh.git(['add', '-A']);
  ctx.sh.git(['commit', '-q', '-m', commitMessage(state, 'docs(problem-fix): pull request number')]);
  ctx.sh.net(['push', 'origin', 'HEAD']);
}

export async function openPr(ctx) {
  const state = needState(ctx);
  if (!working(state)) return finish(ctx, state, 'open-pr');
  const base = 'origin/dev';
  const branch = `fix/ticket-${state.ticketNumber}-${state.run8}`;
  const title = prTitle(state);
  const body = prBody({ run: state, outcome: state.outcome, mode: state.mode, entry: entryOf(state), trailer: `${TRAILER}: ${state.runId}` });
  const texts = checkTexts({ texts: [{ label: 'the pull request text', text: `${title}\n${body}` }], sensitive: state.sensitive });
  if (!texts.ok) {
    discardChanges(ctx);
    await stopFix(ctx, state, { outcome: 'needs_human', reason: `The guard refused the pull request text: ${texts.reasons.join('; ')}` });
    return finish(ctx, state, 'open-pr');
  }
  configureBot(ctx);
  ctx.sh.git(['switch', '-c', branch]);
  ctx.sh.git(['commit', '-q', '-m', commitMessage(state, title, publicText(state.outcome.summary, 400))]);
  ctx.sh.net(['push', 'origin', branch]);
  const pr = createPr(ctx, { base: 'dev', branch, title, body });
  Object.assign(state, { branch, prNumber: pr.number, prUrl: pr.url });
  fillPrNumber(ctx, state, pr.number, base);
  if (await report(ctx, state, { stage: 'dev_pr_open', prNumber: pr.number, prUrl: pr.url })) {
    if (state.mode === 'dry_run') {
      setFinal(state, { outcome: 'code_fix', comment: state.outcome.commentAr, devPrNumber: pr.number, devPrUrl: pr.url, logEntry: entryOf(state) });
      state.halted = 'done';
    }
  }
  return finish(ctx, state, 'open-pr', { pr: String(pr.number) });
}

// ---------------------------------------------------------------- the gate

function readChecks(ctx, number) {
  const out = ctx.sh.ghRead(['pr', 'checks', String(number), '--repo', repoOf(ctx), '--json', 'name,bucket,link'], { allowFail: true });
  try {
    return JSON.parse(out.stdout || '[]');
  } catch {
    return [];
  }
}

function readThreads(ctx, number) {
  const [owner, name] = repoOf(ctx).split('/');
  const query = 'query($owner:String!,$name:String!,$n:Int!){repository(owner:$owner,name:$name){pullRequest(number:$n){reviewThreads(first:100){nodes{isResolved isOutdated comments(first:1){nodes{databaseId author{login} body path line}}}}}}}';
  const out = ctx.sh.ghRead(['api', 'graphql', '-f', `query=${query}`, '-F', `owner=${owner}`, '-F', `name=${name}`, '-F', `n=${number}`], { allowFail: true });
  try {
    return JSON.parse(out.stdout).data.repository.pullRequest.reviewThreads.nodes;
  } catch {
    return [];
  }
}

/** Polls the pull request's checks (and, for a code fix, CodeRabbit's open comments) until it is clear what to do. */
async function waitForChecks(ctx, state, { number, withComments }) {
  const started = ctx.now().getTime();
  let lastBeat = started;
  for (;;) {
    const waited = ctx.now().getTime() - started;
    const checks = readChecks(ctx, number);
    const verdict = evaluateChecks(checks, waited);
    if (verdict !== 'pending') return { verdict, checks, comments: withComments ? openReviewComments(readThreads(ctx, number), state.repliedIds) : [] };
    if (waited > TIMEOUT_MS) return { verdict: 'timeout', checks, comments: [] };
    if (ctx.now().getTime() - lastBeat >= HEARTBEAT_MS) {
      lastBeat = ctx.now().getTime();
      if (!(await report(ctx, state, { stage: state.stage }))) return { verdict: 'stopped', checks, comments: [] };
    }
    await ctx.sleep(POLL_MS);
  }
}

function writeReview(ctx, state, { checks, comments }) {
  const failed = failedChecks(checks).map((c) => {
    const id = runIdOfLink(c.link);
    const logs = id ? ctx.sh.ghRead(['run', 'view', id, '--repo', repoOf(ctx), '--log-failed'], { allowFail: true }).stdout : '';
    return { name: c.name, logTail: tail(logs) };
  });
  writeJson(ctx.root, 'review.json', { round: state.round, pullRequest: state.prNumber, failedChecks: failed, comments });
}

/** The fix's pull request: wait for CI and CodeRabbit. `round` 1 and 2 may ask Claude for a fix (explicit workflow steps follow); round 3 only judges. */
export async function gate(ctx, { round = 1 } = {}) {
  const state = needState(ctx);
  if (!working(state) || state.gate === 'pass') return finish(ctx, state, `gate-${round}`, { fix: 'false' });
  state.round = round;
  const seen = await waitForChecks(ctx, state, { number: state.prNumber, withComments: true });
  if (seen.verdict === 'stopped') return finish(ctx, state, `gate-${round}`, { fix: 'false' });
  const step = seen.verdict === 'timeout' ? 'stop' : nextStep({ verdict: seen.verdict, openComments: seen.comments, round, lastRound: LAST_FIX_GATE });
  if (step === 'pass') state.gate = 'pass';
  if (step === 'fix') {
    writeReview(ctx, state, seen);
    state.fixPending = true;
  }
  if (step === 'stop') await stopFix(ctx, state, { outcome: 'needs_human', reason: seen.verdict === 'timeout' ? 'The checks did not finish in 45 minutes' : `The checks or the review still had problems after ${LAST_FIX_GATE - 1} rounds of fixes` });
  return finish(ctx, state, `gate-${round}`, { fix: String(step === 'fix') });
}

/** After a fix round: guard the whole change again, commit, push, and answer the review comments Claude judged not real. */
export async function pushRound(ctx) {
  const state = needState(ctx);
  if (!working(state) || !state.fixPending) return finish(ctx, state, 'push-round');
  state.fixPending = false;
  ctx.sh.git(['add', '-A']);
  const verdict = guardFix(ctx, state, 'origin/dev', [{ label: 'the review round', text: JSON.stringify(readJson(ctx.root, 'round.json') ?? {}) }]);
  if (!verdict.ok) {
    discardChanges(ctx);
    await stopFix(ctx, state, { outcome: 'needs_human', reason: `The guard refused the fix round: ${verdict.reasons.join('; ')}` });
    return finish(ctx, state, 'push-round');
  }
  const replies = validateRound(readJson(ctx.root, 'round.json'));
  if (ctx.sh.git(['status', '--porcelain']).stdout.trim()) {
    ctx.sh.git(['commit', '-q', '-m', commitMessage(state, `fix(problem-fix): address review round ${state.round}`)]);
    ctx.sh.net(['push', 'origin', 'HEAD']);
  }
  for (const reply of replies) {
    ctx.sh.gh(['api', '-X', 'POST', `repos/${repoOf(ctx)}/pulls/${state.prNumber}/comments/${reply.commentId}/replies`, '-f', `body=${reply.text}`], { allowFail: true });
    state.repliedIds.push(reply.commentId);
  }
  state.gate = 'pending';
  await ctx.sleep(90_000);
  return finish(ctx, state, 'push-round');
}

// ---------------------------------------------------------------- merging

function mergePr(ctx, number, subject, body) {
  ctx.sh.gh(['pr', 'merge', String(number), '--repo', repoOf(ctx), '--squash', '--delete-branch', '--subject', subject, '--body', body]);
  return ctx.sh.ghRead(['pr', 'view', String(number), '--repo', repoOf(ctx), '--json', 'mergeCommit', '--jq', '.mergeCommit.oid']).stdout.trim();
}

/** Squash-merges the fix into `dev` (staging deploys by itself). */
export async function merge(ctx) {
  const state = needState(ctx);
  if (!working(state)) return finish(ctx, state, 'merge');
  try {
    state.devMergeSha = mergePr(ctx, state.prNumber, `${prTitle(state)} (#${state.prNumber})`, `${TRAILER}: ${state.runId}`);
  } catch (error) {
    await stopFix(ctx, state, { outcome: 'needs_human', reason: `The pull request could not be merged into dev: ${error.message}` });
    return finish(ctx, state, 'merge');
  }
  state.entryMerged = true;
  setFinal(state, { outcome: 'code_fix', comment: state.outcome.commentAr, devPrNumber: state.prNumber, devPrUrl: state.prUrl, logEntry: entryOf(state) });
  if (await report(ctx, state, { stage: 'dev_merged', prNumber: state.prNumber, prUrl: state.prUrl }) && state.mode !== 'dev_and_live') state.halted = 'done';
  return finish(ctx, state, 'merge');
}

// ---------------------------------------------------------------- live (main)

/** A fix that reached `dev` but could not go on to production: the run ends as «needs a person», with what was done so far. */
async function stopLive(ctx, state, reason, prNumber) {
  if (prNumber) ctx.sh.gh(['pr', 'close', String(prNumber), '--repo', repoOf(ctx), '--comment', 'Closed by the Solve-with-Claude workflow: the fix did not reach production. See the log entry of the run.'], { allowFail: true });
  setFinal(state, { outcome: 'needs_human', error: `Merged into dev (#${state.prNumber}). Production: ${reason}`, devPrNumber: state.prNumber, devPrUrl: state.prUrl, logEntry: entryOf(state) });
  state.halted = 'done';
  ctx.log(`Production stopped: ${reason}`);
}

/** The fix is copied (cherry-picked) onto a branch from `main`, so nothing else of `dev` goes to production. Conflicts in documents drop the documents' lines; any other conflict stops. */
function cherryPick(ctx, state, branch) {
  const { git, net } = ctx.sh;
  discardChanges(ctx);
  net(['fetch', 'origin', 'main', 'dev']);
  git(['switch', '-C', branch, 'origin/main']);
  const picked = git(['cherry-pick', '--no-commit', state.devMergeSha], { allowFail: true });
  if (picked.status !== 0) {
    const conflicts = git(['diff', '--name-only', '--diff-filter=U']).stdout.split('\n').filter(Boolean);
    const blocking = conflicts.filter((f) => !f.startsWith('docs/') || f.startsWith(ENTRIES_DIR));
    if (!conflicts.length || blocking.length) return { ok: false, reason: `The fix does not apply to main (conflict in ${blocking.join(', ') || 'the cherry-pick'})` };
    for (const f of conflicts) git(['checkout', 'origin/main', '--', f]);
  }
  refreshLog(ctx);
  git(['add', '-A']);
  return { ok: true };
}

async function waitForProduction(ctx, state, mergeSha, mergedAt) {
  const repo = repoOf(ctx);
  const started = ctx.now().getTime();
  while (ctx.now().getTime() - started < DEPLOY_TIMEOUT_MS) {
    const ci = JSON.parse(ctx.sh.ghRead(['run', 'list', '--repo', repo, '--workflow', 'ci.yml', '--branch', 'main', '--commit', mergeSha, '--json', 'status,conclusion', '--limit', '1'], { allowFail: true }).stdout || '[]')[0];
    if (ci?.status === 'completed' && ci.conclusion !== 'success') return { ok: false, reason: 'CI on main failed, so production was not deployed' };
    const deployment = JSON.parse(ctx.sh.ghRead(['api', `repos/${repo}/deployments?environment=production&per_page=5`], { allowFail: true }).stdout || '[]').find((d) => new Date(d.created_at) >= mergedAt);
    if (deployment) {
      const status = JSON.parse(ctx.sh.ghRead(['api', `repos/${repo}/deployments/${deployment.id}/statuses?per_page=1`], { allowFail: true }).stdout || '[]')[0]?.state;
      if (status === 'success') return { ok: true };
      if (status === 'failure' || status === 'error') return { ok: false, reason: 'The production deploy failed' };
    }
    if (!(await report(ctx, state, { stage: state.stage }))) return { ok: false, reason: 'Stopped by the owner while waiting for the deploy' };
    await ctx.sleep(POLL_MS);
  }
  return { ok: false, reason: 'The production deploy did not finish in 40 minutes' };
}

export async function live(ctx) {
  const state = needState(ctx);
  if (!working(state) || state.mode !== 'dev_and_live') return finish(ctx, state, 'live');
  const branch = `fix/ticket-${state.ticketNumber}-${state.run8}-live`;
  const picked = cherryPick(ctx, state, branch);
  if (!picked.ok) {
    discardChanges(ctx);
    await stopLive(ctx, state, picked.reason);
    return finish(ctx, state, 'live');
  }
  const verdict = guardFix(ctx, state, 'origin/main');
  const title = prTitle(state, ' [production]');
  const body = `${prBody({ run: state, outcome: state.outcome, mode: state.mode, entry: entryOf(state), trailer: `${TRAILER}: ${state.runId}` })}\n\nThis is the same fix copied onto a branch from main; lines of plans, decisions and the README that do not apply to main are left out.`;
  const texts = checkTexts({ texts: [{ label: 'the pull request text', text: `${title}\n${body}` }], sensitive: state.sensitive });
  if (!verdict.ok || !texts.ok) {
    discardChanges(ctx);
    await stopLive(ctx, state, `The guard refused the copy for main: ${[...verdict.reasons, ...texts.reasons].join('; ')}`);
    return finish(ctx, state, 'live');
  }
  configureBot(ctx);
  ctx.sh.git(['commit', '-q', '-m', commitMessage(state, title, publicText(state.outcome.summary, 400))]);
  ctx.sh.net(['push', 'origin', branch]);
  const pr = createPr(ctx, { base: 'main', branch, title, body });
  if (!(await report(ctx, state, { stage: 'live_pr_open', prNumber: pr.number, prUrl: pr.url }))) return finish(ctx, state, 'live');
  const seen = await waitForChecks(ctx, state, { number: pr.number, withComments: false });
  if (seen.verdict === 'stopped') return finish(ctx, state, 'live');
  if (seen.verdict !== 'pass') {
    await stopLive(ctx, state, seen.verdict === 'timeout' ? 'The checks of the pull request into main did not finish in 45 minutes' : `The checks of the pull request into main failed (#${pr.number})`, pr.number);
    return finish(ctx, state, 'live');
  }
  const mergedAt = ctx.now();
  const sha = mergePr(ctx, pr.number, `${title} (#${pr.number})`, `${TRAILER}: ${state.runId}`);
  const reported = await report(ctx, state, { stage: 'live_merged', prNumber: pr.number, prUrl: pr.url });
  setFinal(state, { outcome: 'code_fix', comment: state.outcome.commentAr, devPrNumber: state.prNumber, devPrUrl: state.prUrl, livePrNumber: pr.number, livePrUrl: pr.url, logEntry: entryOf(state) });
  if (reported) {
    const deployed = await waitForProduction(ctx, state, sha, mergedAt);
    if (!deployed.ok) Object.assign(state.final, { liveDeployFailed: true, error: deployed.reason });
  }
  state.halted ??= 'done';
  return finish(ctx, state, 'live');
}

// ---------------------------------------------------------------- the record of runs that merged no fix

/**
 * A run that merged no code (an explanation, a stop, a failure) still gets its entry in `dev`, in a documents-only pull request that carries just the entry
 * and the log. In a trial (`dry_run`) it is opened but not merged. It never touches `main`.
 */
export async function docsPr(ctx) {
  const state = loadState(ctx.root);
  if (!state || state.halted === 'stopped' || state.entryMerged || !state.final || (state.path === 'fix' && state.final.outcome === 'code_fix')) return;
  if (!state.entryFields) state.entryFields = { title: 'Problem report (stopped before a result)' };
  const { git, net } = ctx.sh;
  const real = state.final.outcome;
  const branch = `docs/ticket-${state.ticketNumber}-${state.run8}-log`;
  discardChanges(ctx);
  net(['fetch', 'origin', 'dev']);
  git(['switch', '-C', branch, 'origin/dev']);
  writeEntryAndLog(ctx, state, { outcome: real, devPr: '<x>', reason: state.final.error });
  git(['add', '-A']);
  const { files, addedLines } = changes(ctx, 'origin/dev');
  const verdict = checkChanges({ kind: 'docs', files, addedLines, limits: limitsOf(state), run: runInfo(state), sensitive: state.sensitive });
  if (!verdict.ok) {
    ctx.log(`The log entry was not committed: ${verdict.reasons.join('; ')}`);
    discardChanges(ctx);
    return;
  }
  configureBot(ctx);
  const title = `docs(problem-fix): log of run ${state.run8} (${state.ticketLabel})`;
  const body = ['## Summary', `Record of a Solve-with-Claude run that merged no code (${real}).`, '', `- Record of the run: \`${entryOf(state)}\``, '', `${TRAILER}: ${state.runId}`].join('\n');
  git(['commit', '-q', '-m', commitMessage(state, title)]);
  net(['push', 'origin', branch]);
  const pr = createPr(ctx, { base: 'dev', branch, title, body });
  fillPrNumber(ctx, state, pr.number, 'origin/dev');
  state.logPr = pr.number;
  if (!(await report(ctx, state, { stage: 'dev_pr_open', prNumber: pr.number, prUrl: pr.url }))) return saveState(ctx.root, state);
  if (state.mode !== 'dry_run') await mergeLogPr(ctx, state, pr);
  if (state.entryMerged || state.mode === 'dry_run') state.final.logEntry = entryOf(state);
  saveState(ctx.root, state);
  setOutputs(ctx.env, { go: String(!state.halted) });
}

async function mergeLogPr(ctx, state, pr) {
  const seen = await waitForChecks(ctx, state, { number: pr.number, withComments: false });
  if (seen.verdict !== 'pass') {
    ctx.log('The pull request with the log entry was not merged (its checks did not pass).');
    return;
  }
  try {
    mergePr(ctx, pr.number, `docs(problem-fix): log of run ${state.run8} (${state.ticketLabel}) (#${pr.number})`, `${TRAILER}: ${state.runId}`);
  } catch (error) {
    ctx.log(`The pull request with the log entry was not merged: ${error.message}`);
    return;
  }
  state.entryMerged = true;
  await report(ctx, state, { stage: 'dev_merged', prNumber: pr.number, prUrl: pr.url });
}

// ---------------------------------------------------------------- the result

/** What is posted: a trial reports «needs a person» with what it would have done; a run with no result at all reports a failure. */
export function finalFor(state, env = {}) {
  if (!state?.final) return { outcome: 'failed', error: `The workflow ended before it had a result (after the step «${state?.lastStep ?? 'start'}», job ${env.JOB_STATUS ?? 'unknown'})` };
  const final = state.final;
  if (state.mode !== 'dry_run' || (final.outcome !== 'code_fix' && final.outcome !== 'no_code')) return final;
  const what = final.outcome === 'code_fix' ? `pull request #${final.devPrNumber} was opened and not merged` : 'the explanation was written and not sent to the employee';
  const preview = final.comment ? ` Proposed answer: ${final.comment}` : '';
  return { outcome: 'needs_human', comment: '', devPrNumber: final.devPrNumber, devPrUrl: final.devPrUrl, logEntry: final.logEntry, error: `Dry run: ${what}.${preview}` };
}

/** The last step (always runs). Does nothing when the owner stopped the run (the platform would refuse a result anyway). */
export async function result(ctx) {
  const state = loadState(ctx.root);
  if (state?.halted === 'stopped' || state?.resultPosted) return;
  const body = resultBody(finalFor(state, ctx.env));
  try {
    await ctx.platform().result(body);
  } catch (error) {
    if (error instanceof PlatformError && error.status >= 400 && error.status < 500) {
      ctx.log(`The platform did not take the result (${error.status}); it is not tried again.`);
      return;
    }
    throw error;
  }
  if (state) saveState(ctx.root, { ...state, resultPosted: true });
  ctx.log(`Result sent: ${body.outcome}.`);
}
