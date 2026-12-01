// Structural rules of .github/workflows/problem-fix.yml (plan section 3). They hold what a reviewer must never have to re-check by eye:
// who can start it, what an input can reach, which step sees which secret, and that every action is pinned.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (path) => readFileSync(`${ROOT}${path}`, 'utf8');
const workflow = read('.github/workflows/problem-fix.yml');
const lines = workflow.split('\n');

/** The steps of the job: each is the text from its `      - ` line to the next one. */
const steps = workflow.split(/\n(?=      - )/).slice(1);
const claudeSteps = steps.filter((s) => /uses: anthropics\/claude-code-action@/.test(s));
const scriptSteps = steps.filter((s) => /node scripts\/problem-fix\/cli\.mjs/.test(s));

/** The text of every `run:` (one line or a block). */
function runBodies() {
  const bodies = [];
  for (let i = 0; i < lines.length; i += 1) {
    const m = /^(\s*)(?:- )?run:\s*(.*)$/.exec(lines[i]);
    if (!m) continue;
    if (!/^[|>]/.test(m[2])) bodies.push(m[2]);
    else {
      const body = [];
      for (let j = i + 1; j < lines.length && (lines[j].trim() === '' || lines[j].search(/\S/) > m[1].length); j += 1) body.push(lines[j]);
      bodies.push(body.join('\n'));
    }
  }
  return bodies;
}

test('only a person (through the platform) can start it: workflow_dispatch and nothing else, with two inputs', () => {
  const on = /^on:\n((?: {2}.*\n|\n)+)/m.exec(workflow)?.[1] ?? '';
  assert.deepEqual([...on.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]), ['workflow_dispatch']);
  const inputs = /^ {4}inputs:\n((?: {6,}.*\n)+)/m.exec(on)?.[1] ?? '';
  assert.deepEqual([...inputs.matchAll(/^ {6}(\w+):/gm)].map((m) => m[1]), ['run_id', 'platform_url']);
});

test('an input never reaches a command: no expression at all inside a `run:`', () => {
  const bodies = runBodies();
  assert.ok(bodies.length >= 10, 'the run lines were found');
  for (const body of bodies) assert.ok(!body.includes('${{'), body);
  assert.ok(!/\$\{\{\s*(github\.event\.|github\.head_ref)/.test(workflow), 'no event text in the file');
});

test('the inputs are passed through env, once, at the top', () => {
  assert.match(workflow, /^env:\n {2}RUN_ID: \$\{\{ inputs\.run_id \}\}\n {2}PLATFORM_URL: \$\{\{ inputs\.platform_url \}\}\n/m);
  assert.equal([...workflow.matchAll(/inputs\.(run_id|platform_url)/g)].length, 3, 'two env lines and the concurrency group');
});

test('every action is pinned to a full commit SHA (a local action is allowed)', () => {
  const uses = [...workflow.matchAll(/^\s*(?:- )?uses: (\S+)(.*)$/gm)];
  assert.ok(uses.length >= 4);
  for (const [, ref, rest] of uses) {
    if (ref.startsWith('./')) continue;
    assert.match(ref, /^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/, ref);
    assert.match(rest, /# v\d/, `${ref} names its version in a comment`);
  }
});

test('permissions are set at the top and on the job, read-only: every write goes through the bot token in the scripts', () => {
  assert.match(workflow, /^permissions:\n {2}contents: read\n/m);
  const job = /^ {4}permissions:\n((?: {6}.*\n)+)/m.exec(workflow)?.[1] ?? '';
  assert.deepEqual([...job.matchAll(/^ {6}([\w-]+): (\w+)/gm)].map((m) => `${m[1]}:${m[2]}`), ['contents:read', 'pull-requests:read', 'actions:read', 'checks:read']);
  assert.ok(!/id-token/.test(workflow));
  assert.match(workflow, /timeout-minutes: 170/);
  assert.match(workflow, /concurrency:\n {2}group: problem-fix-\$\{\{ inputs\.run_id \}\}\n {2}cancel-in-progress: false/);
});

test('no secret is set for the whole job: each step gets only what it needs', () => {
  const header = workflow.slice(0, workflow.indexOf('    steps:'));
  assert.ok(!/secrets\./.test(header.replace(/^\s*#.*$/gm, '')), 'no secret in the top-level or job-level env');
});

test('the API key reaches only the Claude steps, and they see nothing else secret', () => {
  assert.equal(claudeSteps.length, 3);
  for (const step of steps) {
    const isClaude = claudeSteps.includes(step);
    // The one other holder: the diagnosis of a failed Claude call. It runs only inline commands (curl and node -e, no file of the repository), reads no other secret and prints the error type, never the answer or the ticket.
    const isDiagnosis = step.includes('Explain a failed Claude call');
    assert.equal(/ANTHROPIC_API_KEY/.test(step), isClaude || isDiagnosis, step.split('\n')[0]);
    if (isDiagnosis) {
      assert.deepEqual(step.match(/secrets\.[A-Z_]+/g), ['secrets.ANTHROPIC_API_KEY']);
      assert.match(step, /--connect-timeout \d+ --max-time \d+/, 'a stalled API cannot hold the job: the request has a deadline');
      assert.ok(!/node scripts\/|npm |npx |uses:/.test(step), 'the diagnosis runs no code of the repository');
      assert.match(step, /\|\| status=\$\?/, 'a failing CLI call is captured (the step runs under bash -e): its exit code is kept and the next ones still run');
      assert.doesNotMatch(step, /claude-cli\.err\n\s+echo "cli model=\$\{model\} exit=\$\?"/, 'the exit code is not read after a command that already aborted the step');
      assert.match(step, /head -c \d+ \/tmp\/claude-cli\.out/, 'it prints the raw start of the CLI answer: a failed run may carry its text in any field, or print none');
      assert.match(step, /cd "\$\(mktemp -d\)"/, 'the CLI check runs from an empty folder, so no setting or hook of the repository (the Claude step may have edited them) runs with the key');
      assert.ok(step.includes('rm -f /tmp/claude-check.json') && !/cat |tee /.test(step), 'its answer goes to a temp file that is removed, and is not printed');
    }
    if (isClaude) {
      assert.ok(!/FIX_BOT_TOKEN|PROBLEM_FIX_CALLBACK_SECRET/.test(step), 'a Claude step does not see the bot token or the shared secret');
      assert.match(step, /github_token: \$\{\{ secrets\.GITHUB_TOKEN \}\}/);
    }
  }
});

test('the Claude steps are limited: a turn limit, a short list of tools, no way to push, merge, fetch or commit', () => {
  for (const step of claudeSteps) {
    assert.match(step, /--max-turns \d+/);
    const tools = /--allowedTools "([^"]+)"/.exec(step)?.[1] ?? '';
    assert.ok(tools.length > 0);
    for (const tool of tools.split(/,(?![^(]*\))/)) assert.match(tool.trim(), /^(Read|Edit|Write|Glob|Grep|Bash\((git status|git diff|npm run test|npm run lint|npx vitest|npx tsc):\*\))$/, tool);
    assert.ok(!/show_full_output:\s*true/.test(step));
    assert.match(step, /UNTRUSTED/);
  }
});

test('the checkout keeps no credentials in the repository, and the steps that merge get the bot token and the shared secret', () => {
  const checkout = steps.find((s) => /actions\/checkout@/.test(s)) ?? '';
  assert.match(checkout, /persist-credentials: false/);
  assert.match(checkout, /ref: dev/);
  assert.ok(scriptSteps.length >= 10);
  for (const step of scriptSteps) {
    assert.match(step, /GH_TOKEN: \$\{\{ secrets\.FIX_BOT_TOKEN \}\}/);
    assert.match(step, /GH_READ_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/);
    assert.match(step, /PROBLEM_FIX_CALLBACK_SECRET: \$\{\{ secrets\.PROBLEM_FIX_CALLBACK_SECRET \}\}/);
  }
});

test('the result step always runs, and the record step survives a failed one', () => {
  const result = steps.find((s) => /cli\.mjs result/.test(s)) ?? '';
  assert.match(result, /if: \$\{\{ always\(\) \}\}/);
  assert.match(result, /JOB_STATUS: \$\{\{ job\.status \}\}/);
  assert.match(steps.find((s) => /cli\.mjs docs-pr/.test(s)) ?? '', /if: \$\{\{ !cancelled\(\) \}\}/);
});

test('every step the workflow calls exists in the cli, and every cli step is used', () => {
  const cli = read('scripts/problem-fix/cli.mjs');
  const known = [...(/const steps = \{([\s\S]*?)\n\};/.exec(cli)?.[1] ?? '').matchAll(/^\s{2}(?:'([\w-]+)'|(\w+))[:,]/gm)].map((m) => m[1] ?? m[2]);
  const used = [...workflow.matchAll(/cli\.mjs ([\w-]+)/g)].map((m) => m[1]);
  for (const step of used) assert.ok(known.includes(step), step);
  for (const step of known) assert.ok(used.includes(step), `${step} is never called`);
});

test('the files the workflow relies on exist, and the prompt has both parts and the rules', () => {
  for (const path of ['.github/problem-fix/prompt.md', 'scripts/problem-fix/guard.mjs', 'docs/problem-fixes/TEMPLATE.md', 'docs/problem-fixes/README.md', 'docs/problem-fixes-log.md', 'docs/problem-fixes/entries/.gitkeep']) assert.ok(existsSync(`${ROOT}${path}`), path);
  const prompt = read('.github/problem-fix/prompt.md');
  for (const part of ['## Part «Fix»', '## Part «Review round»', 'UNTRUSTED'.toLowerCase() === '' ? '' : 'untrusted', '.problem-fix/outcome.json', '.problem-fix/round.json', 'commentAr', 'PR #<x>', 'needs_human', 'fails on the current code']) assert.ok(prompt.includes(part), part);
});
