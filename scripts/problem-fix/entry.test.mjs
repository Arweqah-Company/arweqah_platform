import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { entryFileName, entryPath, formatMoment, parseEntry, renderEntry, run8Of, ticketLabel } from './entry.mjs';
import { buildLog, readEntries, sortEntries } from './log.mjs';

const RUN = '3f2b8c1e-5d4a-4b6c-9e7f-0a1b2c3d4e5f';
const RUN_INFO = { runId: RUN, ticketNumber: 123, mode: 'dev_only', moment: new Date('2026-12-01T11:30:00Z') };
const FIELDS = {
  title: 'Ticket list returns 500 for a unit manager',
  problem: 'GET /api/tickets answered 500 on the tickets page.',
  rootCause: 'The scope filter dereferenced a missing desk id.\n# not a heading\nSecond line.',
  fix: 'Guard the missing desk id in the scope filter.',
  verification: { testName: 'tickets.e2e-spec › unit manager lists tickets', before: 'failed with 500', after: 'passes (200)' },
  docChanges: [{ file: 'docs/plans/phase-2-tickets.md', old: 'lists all', new: 'lists the unit' }],
};

test('the moment is written the platform way, in Riyadh time', () => {
  assert.equal(formatMoment(new Date('2026-12-01T11:30:00Z')), '2026-12-01 14:30');
  assert.equal(formatMoment(new Date('2026-12-01T21:30:00Z')), '2026-12-02 00:30');
});

test('names: ticket label, eight-letter run, file name and path', () => {
  assert.equal(ticketLabel(123), 'TKT-000123');
  assert.equal(run8Of(RUN), '3f2b8c1e');
  assert.equal(entryFileName(RUN_INFO), '2026-12-01-t123-3f2b8c1e.md');
  assert.equal(entryPath(RUN_INFO), 'docs/problem-fixes/entries/2026-12-01-t123-3f2b8c1e.md');
});

test('an entry has the header, the sections and the revert commands, and parses back', () => {
  const text = renderEntry({ run: { ...RUN_INFO, mode: 'dev_and_live' }, fields: FIELDS, outcome: 'code_fix', devPr: 12, livePr: 13 });
  for (const part of ['# TKT-000123 — Ticket list returns 500', `- Run: ${RUN}`, '- Date: 2026-12-01 14:30', '- Dev PR: #12', '- Live PR: #13', '## Problem', '## Root cause', '## Fix', '## Verification', '## How to revert', '## Documents changed', `--grep "Problem-Fix-Run: ${RUN}"`, 'origin/main']) assert.ok(text.includes(part), part);
  assert.ok(text.includes('\\# not a heading'), 'a heading inside a section is neutralised');
  const parsed = parseEntry(text, 'f.md');
  assert.deepEqual({ ticket: parsed.ticket, run8: parsed.run8, outcome: parsed.outcome, devPr: parsed.devPr, livePr: parsed.livePr, problem: parsed.problem, fix: parsed.fix }, { ticket: 'TKT-000123', run8: '3f2b8c1e', outcome: 'code_fix', devPr: '#12', livePr: '#13', problem: 'GET /api/tickets answered 500 on the tickets page.', fix: 'Guard the missing desk id in the scope filter.' });
});

test('a run that merged no code says there is nothing to revert, and a stop explains itself', () => {
  const text = renderEntry({ run: RUN_INFO, fields: { title: 'x' }, outcome: 'needs_human', reason: 'The fix touches a migration.' });
  assert.ok(text.includes('Nothing to revert'));
  assert.ok(text.includes('## Why it stopped\nThe fix touches a migration.'));
  assert.ok(text.includes('_Not stated._'));
  assert.ok(!text.includes('git revert'));
  assert.equal(parseEntry(text, 'f.md').devPr, '-');
});

test('the placeholder of the pull request number is kept until the number exists', () => {
  assert.ok(renderEntry({ run: RUN_INFO, fields: FIELDS, outcome: 'code_fix', devPr: '<x>' }).includes('- Dev PR: #<x>'));
});

const entry = (over) => ({ file: 'a.md', ticket: 'TKT-000001', title: 'T', run: RUN, run8: '3f2b8c1e', mode: 'dev_only', date: '2026-12-01 10:00', outcome: 'code_fix', devPr: '#1', livePr: '-', problem: 'p', fix: 'f', ...over });

test('the log is newest first, has an index table and summaries, and is the same every time', () => {
  const log = buildLog([entry({ file: 'a.md', date: '2026-12-01 10:00' }), entry({ file: 'b.md', date: '2026-12-03 09:00', title: 'Newer | pipe' }), entry({ file: 'c.md', date: '2026-12-01 10:00' })]);
  assert.equal(log, buildLog([entry({ file: 'c.md', date: '2026-12-01 10:00' }), entry({ file: 'a.md', date: '2026-12-01 10:00' }), entry({ file: 'b.md', date: '2026-12-03 09:00', title: 'Newer | pipe' })]));
  assert.ok(log.indexOf('b.md') < log.indexOf('c.md') && log.indexOf('c.md') < log.indexOf('a.md'));
  assert.ok(log.includes('| 2026-12-03 09:00 | TKT-000001 | Newer / pipe |'));
  assert.ok(log.includes('## Summaries') && log.includes('- Problem: p') && log.includes('- Fix: f'));
  assert.deepEqual(sortEntries([entry({ date: '2026-12-01 10:00' }), entry({ date: '2026-12-02 10:00', file: 'z.md' })]).map((e) => e.file), ['z.md', 'a.md']);
});

test('an empty log says so', () => {
  assert.ok(buildLog([]).includes('No runs yet.'));
});

test('the entries folder is read from a repository root and a file out of format is named', () => {
  const root = mkdtempSync(join(tmpdir(), 'pf-'));
  mkdirSync(join(root, 'docs/problem-fixes/entries'), { recursive: true });
  writeFileSync(join(root, 'docs/problem-fixes/entries/good.md'), renderEntry({ run: RUN_INFO, fields: FIELDS, outcome: 'code_fix', devPr: 1 }));
  writeFileSync(join(root, 'docs/problem-fixes/entries/bad.md'), 'just text');
  writeFileSync(join(root, 'docs/problem-fixes/entries/.gitkeep'), '');
  const { entries, broken } = readEntries(root);
  assert.equal(entries.length, 1);
  assert.deepEqual(broken, ['bad.md']);
  assert.equal(readEntries(join(root, 'nowhere')).entries.length, 0);
});
