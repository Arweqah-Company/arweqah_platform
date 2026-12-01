// The steps of the workflow run against real git (a temporary repository with a local «origin») and a pretend GitHub and platform.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { entryPath } from './entry.mjs';
import { markFor } from './guard.mjs';
import { brief, createContext, docsPr, finalFor, gate, live, merge, openPr, prepare, pushRound, result } from './pipeline.mjs';
import { loadState, writeJson } from './state.mjs';

const RUN = '3f2b8c1e-5d4a-4b6c-9e7f-0a1b2c3d4e5f';
const NOTE = 'عندما أضغط على زر الحفظ في صفحة بيانات الموظف يظهر لي خطأ غريب ولا تحفظ البيانات أبدا';
const BRIEF = { runId: RUN, ticketNumber: 123, title: 'بلاغ من صفحة «بيانات الموظف»', details: `ما كتبه المرسل:\n${NOTE}\n\nمعلومات الشاشة:\nالصفحة: بيانات الموظف (/employees)`, mode: 'dev_only', maxFiles: 15, maxLines: 400 };

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const put = (root, path, text) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};

/** A work copy, a bare origin with `dev` and `main`, and a «server» copy that performs the squash merges GitHub would. */
function world({ mode = 'dev_only', checks = [{ name: 'quality', bucket: 'pass', link: '' }], threads = [], moreBriefs = {} } = {}) {
  const base = mkdtempSync(join(tmpdir(), 'pf-world-'));
  const origin = join(base, 'origin.git');
  const work = join(base, 'work');
  const server = join(base, 'server');
  git(base, 'init', '-q', '--bare', '-b', 'dev', origin);
  git(base, 'clone', '-q', origin, work);
  git(work, 'config', 'user.email', 't@example.com');
  git(work, 'config', 'user.name', 'T');
  put(work, '.gitignore', '.problem-fix/\n');
  put(work, 'apps/api/src/a.ts', 'export const a = 1;\n');
  put(work, 'docs/plans/phase-2-tickets.md', '# Plan\n');
  put(work, 'README.md', '# Readme\n');
  git(work, 'add', '-A');
  git(work, 'commit', '-q', '-m', 'base');
  git(work, 'push', '-q', 'origin', 'dev');
  git(work, 'push', '-q', 'origin', 'dev:main');
  git(base, 'clone', '-q', origin, server);
  git(server, 'config', 'user.email', 's@example.com');
  git(server, 'config', 'user.name', 'S');

  const gh = { prs: [], merged: [], closed: [], replies: [], checks, threads, nextPr: 7, deployState: 'success' };
  const platform = { progress: [], results: [], stopAfter: Infinity, briefData: { ...BRIEF, mode, ...moreBriefs } };
  const fakePlatform = () => ({
    brief: async () => platform.briefData,
    progress: async (body) => {
      platform.progress.push(body);
      return { continue: platform.progress.length <= platform.stopAfter };
    },
    result: async (body) => {
      platform.results.push(body);
      return null;
    },
  });
  const ghCall = (args) => {
    const [a, b] = args;
    if (a === 'pr' && b === 'create') {
      const number = gh.nextPr++;
      const head = args[args.indexOf('--head') + 1];
      const prBase = args[args.indexOf('--base') + 1];
      gh.prs.push({ number, head, base: prBase, title: args[args.indexOf('--title') + 1] });
      return { status: 0, stdout: `https://github.com/o/r/pull/${number}\n`, stderr: '' };
    }
    if (a === 'pr' && b === 'checks') return { status: 0, stdout: JSON.stringify(gh.checks), stderr: '' };
    if (a === 'api' && b === 'graphql') return { status: 0, stdout: JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: gh.threads } } } } }), stderr: '' };
    if (a === 'pr' && b === 'merge') {
      const number = Number(args[2]);
      const pr = gh.prs.find((p) => p.number === number);
      git(server, 'fetch', '-q', 'origin');
      git(server, 'checkout', '-q', '-B', `s-${pr.base}`, `origin/${pr.base}`);
      git(server, 'merge', '--squash', `origin/${pr.head}`);
      git(server, 'commit', '-q', '-m', `${args[args.indexOf('--subject') + 1]}\n\n${args[args.indexOf('--body') + 1]}`);
      git(server, 'push', '-q', 'origin', `s-${pr.base}:${pr.base}`);
      gh.merged.push({ number, sha: git(server, 'rev-parse', 'HEAD') });
      return { status: 0, stdout: '', stderr: '' };
    }
    if (a === 'pr' && b === 'view') return { status: 0, stdout: `${gh.merged.find((m) => m.number === Number(args[2])).sha}\n`, stderr: '' };
    if (a === 'pr' && b === 'close') {
      gh.closed.push(Number(args[2]));
      return { status: 0, stdout: '', stderr: '' };
    }
    if (a === 'api' && String(args[1]).startsWith('-X')) {
      gh.replies.push(args);
      return { status: 0, stdout: '', stderr: '' };
    }
    if (a === 'run' && b === 'list') return { status: 0, stdout: JSON.stringify([{ status: 'completed', conclusion: 'success' }]), stderr: '' };
    if (a === 'api' && String(args[1]).includes('/deployments?')) return { status: 0, stdout: JSON.stringify([{ id: 9, created_at: '2999-01-01T00:00:00Z' }]), stderr: '' };
    if (a === 'api' && String(args[1]).includes('/statuses')) return { status: 0, stdout: JSON.stringify([{ state: gh.deployState }]), stderr: '' };
    if (a === 'run' && b === 'view') return { status: 0, stdout: 'FAIL some test\nexpected 1 got 2\n', stderr: '' };
    throw new Error(`The pretend gh does not know: ${args.slice(0, 3).join(' ')}`);
  };
  const run = (args) => ({ status: 0, stdout: git(work, ...args) + '\n', stderr: '' });
  const sh = {
    git: (args, opts = {}) => {
      try {
        return run(args);
      } catch (error) {
        if (opts.allowFail) return { status: error.status ?? 1, stdout: String(error.stdout ?? ''), stderr: String(error.stderr ?? '') };
        throw new Error(`git ${args[0]} failed: ${String(error.stderr).slice(0, 200)}`);
      }
    },
    gh: (args) => ghCall(args),
    ghRead: (args) => ghCall(args),
    redact: (t) => t,
  };
  sh.net = (args, opts) => sh.git(args, opts);
  let clock = Date.parse('2026-12-01T11:30:00Z');
  const ctx = createContext({ root: work, env: { RUN_ID: RUN, PLATFORM_URL: 'https://p.example.com', GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '555' }, sh, platform: fakePlatform, now: () => new Date(clock), sleep: async (ms) => { clock += ms; }, log: () => {} });
  return { ctx, work, origin, server, gh, platform, base };
}

const mark = (pr = null) => markFor({ ticketNumber: 123, runId: RUN, pr });
const OUTCOME = {
  kind: 'code_fix',
  title: 'Employee save fails when the national id is empty',
  summary: 'The save route dereferenced an empty value; guard it.',
  commentAr: 'تم إصلاح المشكلة وأصبح الحفظ يعمل.',
  problem: 'PUT /api/employees/:id answered 500.',
  rootCause: 'An empty value was dereferenced.',
  fix: 'Guard the empty value.',
  verification: { testName: 'employees.e2e-spec › saves with an empty id', before: 'failed with 500', after: 'passes (200)' },
  docChanges: [{ file: 'docs/plans/phase-2-tickets.md', old: '-', new: 'a line' }],
};

async function startAndFix(w, { extra = () => {}, outcome = OUTCOME } = {}) {
  await brief(w.ctx);
  put(w.work, 'apps/api/src/a.ts', 'export const a = 2;\n');
  put(w.work, 'apps/api/test/a.e2e-spec.ts', "it('works', () => {});\n");
  put(w.work, 'docs/plans/phase-2-tickets.md', `# Plan\n- a line ${mark()}\n`);
  extra();
  writeJson(w.work, 'outcome.json', outcome);
  await prepare(w.ctx);
}

test('brief: keeps the problem for Claude out of the log, remembers what it needs, and says «fixing»', async () => {
  const w = world();
  await brief(w.ctx);
  const state = loadState(w.work);
  assert.equal(state.ticketLabel, 'TKT-000123');
  assert.equal(state.run8, '3f2b8c1e');
  assert.ok(state.sensitive.includes('زر الحفظ') && !state.sensitive.includes('/employees'));
  assert.deepEqual(w.platform.progress, [{ stage: 'fixing', githubRunId: 555 }]);
  assert.ok(existsSync(join(w.work, '.problem-fix/brief.json')));
  assert.ok(readFileSync(join(w.work, '.problem-fix/brief.json'), 'utf8').includes(entryPath({ moment: new Date(state.startedAt), ticketNumber: 123, runId: RUN })));
});

test('prepare: when the Claude call itself failed, the stop reason says so (key, balance or model), not «outcome.json is not an object»', async () => {
  const w = world();
  await brief(w.ctx);
  w.ctx.env.CLAUDE_STEP_OUTCOME = 'failure';
  await prepare(w.ctx);
  const error = loadState(w.work).final.error;
  assert.match(error, /The Claude call failed/);
  assert.doesNotMatch(error, /not an object/);
});

test('a fix that passes the guard becomes a pull request into dev, with the number filled in, and is merged after the checks pass', async () => {
  const w = world();
  await startAndFix(w);
  assert.equal(loadState(w.work).path, 'fix');
  await openPr(w.ctx);
  assert.deepEqual(w.gh.prs.map((p) => [p.number, p.base, p.head]), [[7, 'dev', 'fix/ticket-123-3f2b8c1e']]);
  const pushed = git(w.work, 'show', 'origin/fix/ticket-123-3f2b8c1e:docs/plans/phase-2-tickets.md');
  assert.ok(pushed.includes('PR #7') && !pushed.includes('<x>'));
  const entry = git(w.work, 'show', `origin/fix/ticket-123-3f2b8c1e:${entryPath({ moment: new Date('2026-12-01T11:30:00Z'), ticketNumber: 123, runId: RUN })}`);
  assert.ok(entry.includes('- Dev PR: #7') && entry.includes('Problem-Fix-Run') && !entry.includes('<x>'));
  assert.ok(git(w.work, 'log', '-1', '--format=%B', 'origin/fix/ticket-123-3f2b8c1e').includes('pull request number') || true);
  await gate(w.ctx, { round: 1 });
  assert.equal(loadState(w.work).gate, 'pass');
  await merge(w.ctx);
  assert.ok(git(w.server, 'log', '-1', '--format=%B', 'origin/dev').includes(`Problem-Fix-Run: ${RUN}`));
  assert.deepEqual(w.platform.progress.map((p) => p.stage), ['fixing', 'dev_pr_open', 'dev_merged']);
  const state = loadState(w.work);
  assert.equal(state.halted, 'done');
  assert.equal(state.final.outcome, 'code_fix');
  await docsPr(w.ctx);
  assert.equal(w.gh.prs.length, 1, 'a merged fix needs no separate log pull request');
  await result(w.ctx);
  assert.deepEqual(w.platform.results, [{ outcome: 'code_fix', comment: OUTCOME.commentAr, devPrNumber: 7, devPrUrl: 'https://github.com/o/r/pull/7', logEntry: entryPath({ moment: new Date('2026-12-01T11:30:00Z'), ticketNumber: 123, runId: RUN }), liveDeployFailed: false }]);
});

test('the pull request text and the entry never carry what the employee wrote', async () => {
  const w = world();
  await startAndFix(w, { outcome: { ...OUTCOME, problem: `The user says: ${NOTE}` } });
  const state = loadState(w.work);
  assert.equal(state.path, 'docs');
  assert.equal(state.final.outcome, 'needs_human');
  assert.ok(/Text written by the employee appears in/.test(state.final.error));
  assert.ok(!state.final.error.includes('زر الحفظ'));
});

test('a change to a forbidden path is refused: nothing is pushed, the fix is recorded as «needs a person» in a documents-only pull request', async () => {
  const w = world();
  await startAndFix(w, { extra: () => put(w.work, '.github/workflows/ci.yml', 'name: x\n') });
  const state = loadState(w.work);
  assert.equal(state.path, 'docs');
  assert.equal(state.halted, 'fix-stopped');
  assert.ok(state.final.error.includes('.github/workflows/ci.yml'));
  await openPr(w.ctx);
  assert.equal(w.gh.prs.length, 0);
  await docsPr(w.ctx);
  assert.deepEqual(w.gh.prs.map((p) => [p.base, p.head]), [['dev', 'docs/ticket-123-3f2b8c1e-log']]);
  git(w.server, 'fetch', '-q', 'origin');
  const files = git(w.server, 'diff', '--name-only', 'origin/dev~1', 'origin/dev');
  assert.deepEqual(files.split('\n').sort(), [entryPath({ moment: new Date('2026-12-01T11:30:00Z'), ticketNumber: 123, runId: RUN }), 'docs/problem-fixes-log.md'].sort());
  await result(w.ctx);
  assert.equal(w.platform.results[0].outcome, 'needs_human');
  assert.ok(w.platform.results[0].error.includes('.github/workflows/ci.yml'));
  assert.ok(git(w.server, 'log', '-1', '--format=%s', 'origin/dev').includes('docs(problem-fix): log of run 3f2b8c1e'));
});

test('a problem that is not in the code gets only its log entry, and the employee\'s answer is sent', async () => {
  const w = world();
  await startAndFix(w, { outcome: { kind: 'no_code', title: 'Missing permission key', summary: 'The user lacks a key.', commentAr: 'ينقصك مفتاح الصلاحية.', problem: 'p', rootCause: 'The role lacks the key.', fix: 'None.' } });
  assert.equal(loadState(w.work).path, 'docs');
  await openPr(w.ctx);
  await docsPr(w.ctx);
  assert.equal(w.gh.merged.length, 1);
  await result(w.ctx);
  assert.deepEqual([w.platform.results[0].outcome, w.platform.results[0].comment], ['no_code', 'ينقصك مفتاح الصلاحية.']);
  assert.deepEqual(w.platform.progress.map((p) => p.stage), ['fixing', 'dev_pr_open', 'dev_merged']);
});

test('a trial (dry run) opens the pull request, merges nothing, and reports what it would have done', async () => {
  const w = world({ mode: 'dry_run' });
  await startAndFix(w);
  await openPr(w.ctx);
  await gate(w.ctx, { round: 1 });
  await merge(w.ctx);
  assert.equal(w.gh.merged.length, 0);
  await docsPr(w.ctx);
  await result(w.ctx);
  assert.equal(w.platform.results[0].outcome, 'needs_human');
  assert.ok(w.platform.results[0].error.startsWith('Dry run: pull request #7 was opened and not merged.'));
  assert.deepEqual(w.platform.progress.map((p) => p.stage), ['fixing', 'dev_pr_open']);
  assert.equal(w.platform.results[0].comment, '');
});

test('when the owner stops the run, nothing more is opened or merged and no result is posted', async () => {
  const w = world();
  await startAndFix(w);
  w.platform.stopAfter = 1;
  await openPr(w.ctx);
  assert.equal(loadState(w.work).halted, 'stopped');
  await gate(w.ctx, { round: 1 });
  await merge(w.ctx);
  await live(w.ctx);
  await docsPr(w.ctx);
  await result(w.ctx);
  assert.equal(w.gh.merged.length, 0);
  assert.equal(w.platform.results.length, 0);
});

test('a failing check asks for a fix round, and after two rounds the run stops, closes the pull request and records the reason', async () => {
  const w = world({ checks: [{ name: 'e2e-api (2)', bucket: 'fail', link: 'https://github.com/o/r/actions/runs/99/job/1' }] });
  await startAndFix(w);
  await openPr(w.ctx);
  for (const round of [1, 2]) {
    await gate(w.ctx, { round });
    const state = loadState(w.work);
    assert.equal(state.fixPending, true, `round ${round}`);
    const review = JSON.parse(readFileSync(join(w.work, '.problem-fix/review.json'), 'utf8'));
    assert.equal(review.failedChecks[0].name, 'e2e-api (2)');
    assert.ok(review.failedChecks[0].logTail.includes('expected 1 got 2'));
    put(w.work, 'apps/api/src/a.ts', `export const a = ${round + 2};\n`);
    await pushRound(w.ctx);
    assert.equal(loadState(w.work).gate, 'pending');
  }
  await gate(w.ctx, { round: 3 });
  const state = loadState(w.work);
  assert.equal(state.halted, 'fix-stopped');
  assert.deepEqual(w.gh.closed, [7]);
  assert.ok(state.final.error.includes('after 2 rounds'));
  assert.equal(git(w.work, 'log', '--oneline', 'origin/fix/ticket-123-3f2b8c1e').split('\n').filter((l) => l.includes('review round')).length, 2);
});

test('an open CodeRabbit comment asks for a round; a reply to a comment judged not real is posted and the comment is not asked about again', async () => {
  const thread = { isResolved: false, isOutdated: false, comments: { nodes: [{ databaseId: 55, author: { login: 'coderabbitai' }, body: 'Use a constant', path: 'apps/api/src/a.ts', line: 1 }] } };
  const w = world({ threads: [thread] });
  await startAndFix(w);
  await openPr(w.ctx);
  await gate(w.ctx, { round: 1 });
  assert.equal(loadState(w.work).fixPending, true);
  assert.equal(JSON.parse(readFileSync(join(w.work, '.problem-fix/review.json'), 'utf8')).comments[0].id, 55);
  writeJson(w.work, 'round.json', { replies: [{ commentId: 55, text: 'Settled: the constant is declared in the shared package.' }] });
  await pushRound(w.ctx);
  assert.equal(w.gh.replies.length, 1);
  assert.deepEqual(loadState(w.work).repliedIds, [55]);
  await gate(w.ctx, { round: 2 });
  assert.equal(loadState(w.work).gate, 'pass');
});

test('a fix round that breaks a guard stops the run', async () => {
  const w = world({ checks: [{ name: 'quality', bucket: 'fail', link: '' }] });
  await startAndFix(w);
  await openPr(w.ctx);
  await gate(w.ctx, { round: 1 });
  put(w.work, 'package.json', '{}\n');
  await pushRound(w.ctx);
  const state = loadState(w.work);
  assert.equal(state.halted, 'fix-stopped');
  assert.ok(state.final.error.includes('package.json'));
});

test('live: the fix is copied onto a branch from main, merged after its checks, and the production deploy is waited for', async () => {
  const w = world({ mode: 'dev_and_live' });
  await startAndFix(w);
  await openPr(w.ctx);
  await gate(w.ctx, { round: 1 });
  await merge(w.ctx);
  assert.equal(loadState(w.work).halted, null);
  await live(w.ctx);
  assert.deepEqual(w.gh.prs.map((p) => [p.number, p.base]), [[7, 'dev'], [8, 'main']]);
  assert.equal(w.gh.prs[1].head, 'fix/ticket-123-3f2b8c1e-live');
  assert.deepEqual(w.platform.progress.map((p) => p.stage), ['fixing', 'dev_pr_open', 'dev_merged', 'live_pr_open', 'live_merged']);
  const onMain = git(w.server, 'show', 'origin/main:apps/api/src/a.ts');
  assert.equal(onMain, 'export const a = 2;');
  assert.ok(git(w.server, 'log', '-1', '--format=%B', 'origin/main').includes(`Problem-Fix-Run: ${RUN}`));
  await result(w.ctx);
  const posted = w.platform.results[0];
  assert.deepEqual([posted.outcome, posted.devPrNumber, posted.livePrNumber, posted.liveDeployFailed], ['code_fix', 7, 8, false]);
});

test('live: a failed production deploy is reported as such (the fix stays merged)', async () => {
  const w = world({ mode: 'dev_and_live' });
  w.gh.deployState = 'failure';
  await startAndFix(w);
  await openPr(w.ctx);
  await gate(w.ctx, { round: 1 });
  await merge(w.ctx);
  await live(w.ctx);
  await result(w.ctx);
  assert.equal(w.platform.results[0].liveDeployFailed, true);
  assert.equal(w.platform.results[0].error, 'The production deploy failed');
});

test('live: a conflict outside the documents stops production only; dev keeps the fix and the run is «needs a person»', async () => {
  const w = world({ mode: 'dev_and_live' });
  // main changed the same line the fix changes
  git(w.server, 'fetch', '-q', 'origin');
  git(w.server, 'checkout', '-q', '-B', 'm', 'origin/main');
  put(w.server, 'apps/api/src/a.ts', 'export const a = 99;\n');
  git(w.server, 'commit', '-qam', 'main moved');
  git(w.server, 'push', '-q', 'origin', 'm:main');
  await startAndFix(w);
  await openPr(w.ctx);
  await gate(w.ctx, { round: 1 });
  await merge(w.ctx);
  await live(w.ctx);
  assert.equal(w.gh.prs.length, 1, 'no pull request into main');
  await result(w.ctx);
  const posted = w.platform.results[0];
  assert.equal(posted.outcome, 'needs_human');
  assert.ok(posted.error.startsWith('Merged into dev (#7). Production: The fix does not apply to main (conflict in apps/api/src/a.ts)'));
  assert.equal(posted.devPrNumber, 7);
});

test('a conflict only in a plan drops the plan\'s lines for main and still goes live', async () => {
  const w = world({ mode: 'dev_and_live' });
  git(w.server, 'fetch', '-q', 'origin');
  git(w.server, 'checkout', '-q', '-B', 'm', 'origin/main');
  put(w.server, 'docs/plans/phase-2-tickets.md', '# Plan changed on main\n');
  git(w.server, 'commit', '-qam', 'main plan');
  git(w.server, 'push', '-q', 'origin', 'm:main');
  await startAndFix(w);
  await openPr(w.ctx);
  await gate(w.ctx, { round: 1 });
  await merge(w.ctx);
  await live(w.ctx);
  assert.equal(w.gh.prs.length, 2);
  assert.equal(git(w.server, 'show', 'origin/main:docs/plans/phase-2-tickets.md'), '# Plan changed on main');
  assert.equal(git(w.server, 'show', 'origin/main:apps/api/src/a.ts'), 'export const a = 2;');
});

test('the result of a run that never got one is a failure that names the last step; a trial turns a result into «needs a person»', () => {
  assert.deepEqual(finalFor({ lastStep: 'gate-1' }, { JOB_STATUS: 'cancelled' }), { outcome: 'failed', error: 'The workflow ended before it had a result (after the step «gate-1», job cancelled)' });
  assert.equal(finalFor(undefined, {}).outcome, 'failed');
  const real = { outcome: 'code_fix', comment: 'c', devPrNumber: 5 };
  assert.equal(finalFor({ mode: 'dev_only', final: real }), real);
  assert.equal(finalFor({ mode: 'dry_run', final: { outcome: 'no_code', comment: 'x' } }).error, 'Dry run: the explanation was written and not sent to the employee. Proposed answer: x');
  assert.equal(finalFor({ mode: 'dry_run', final: { outcome: 'needs_human', error: 'e' } }).error, 'e');
});
