import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entryPath } from './entry.mjs';
import { checkChanges, copiesSource, fillPlaceholder, isForbidden, isTestFile, markFor, markPattern, parseAddedLines, parseNumstat, secretFindings, sensitiveOf } from './guard.mjs';

const RUN = { ticketNumber: 123, runId: '3f2b8c1e-5d4a-4b6c-9e7f-0a1b2c3d4e5f', moment: new Date('2026-12-01T11:30:00Z') };
const ENTRY = entryPath(RUN);
const LIMITS = { maxFiles: 15, maxLines: 400 };
const file = (path, added = 5, deleted = 1, binary = false) => ({ path, added, deleted, binary });
const GOOD = [file('apps/api/src/modules/tickets/application/services/tickets.service.ts'), file('apps/api/test/tickets.e2e-spec.ts'), file(ENTRY, 30, 0), file('docs/problem-fixes-log.md', 4, 0)];
const check = (over = {}) => checkChanges({ kind: 'fix', files: GOOD, addedLines: {}, limits: LIMITS, run: RUN, ...over });

test('a small code fix with a test and its entry passes', () => {
  assert.deepEqual(check(), { ok: true, reasons: [] });
});

test('the paths the workflow may not touch are refused', () => {
  for (const path of ['.github/workflows/ci.yml', '.github/problem-fix/prompt.md', 'scripts/problem-fix/guard.mjs', 'CLAUDE.md', '.npmrc', 'package.json', 'package-lock.json', 'apps/api/package.json', 'packages/shared/package.json', 'docker-compose.yml', 'docker/api.Dockerfile', 'apps/api/src/database/migrations/1796450000000-X.ts', '.env.example', 'turbo.json', 'apps/web/tsconfig.json', '.claude/skills/x/SKILL.md', 'apps/api/Dockerfile']) {
    assert.equal(isForbidden(path), true, path);
    const result = check({ files: [...GOOD, file(path)] });
    assert.equal(result.ok, false, path);
    assert.ok(result.reasons.some((r) => r.includes(path)), path);
  }
  for (const path of ['apps/api/src/database/seeds/x.ts', 'apps/web/src/features/tickets/a.tsx', 'packages/shared/src/x.ts', 'e2e/tests/a.spec.ts']) assert.equal(isForbidden(path), false, path);
});

test('files outside the code folders and the allowed documents are refused', () => {
  for (const path of ['notes.txt', 'docs/database-design.md', 'docs/user-manual/screens/a.png', 'LICENSE']) assert.equal(check({ files: [...GOOD, file(path)] }).ok, false, path);
  for (const path of ['docs/plans/phase-2-tickets.md', 'docs/decisions.md', 'README.md', 'docs/user-manual/sections/34-tickets.en.md']) {
    const result = check({ files: [...GOOD, file(path)], addedLines: {} });
    assert.equal(result.ok, true, path);
  }
});

test('binary files are refused', () => {
  assert.equal(check({ files: [...GOOD, file('apps/web/public/x.png', 0, 0, true)] }).ok, false);
});

test('the size limits count the code, not the entry or the log', () => {
  assert.equal(check({ files: [...GOOD, file('apps/api/src/a.ts', 396, 0)] }).ok, false);
  assert.equal(check({ files: [...GOOD, file('apps/api/src/a.ts', 388, 0)] }).ok, true);
  const many = Array.from({ length: 14 }, (_, i) => file(`apps/api/src/f${i}.ts`, 1, 0));
  assert.equal(check({ files: [...GOOD, ...many] }).ok, false);
  assert.equal(check({ files: [...GOOD, ...many.slice(0, 12)], limits: { maxFiles: 15, maxLines: 400 } }).ok, true);
  assert.equal(check({ files: [...GOOD], limits: { maxFiles: 2, maxLines: 400 } }).ok, true, 'the entry and the log are not counted');
});

test('a code fix needs a new or changed test and the entry of its run', () => {
  assert.ok(check({ files: GOOD.filter((f) => !f.path.includes('e2e-spec')) }).reasons.some((r) => r.includes('test')));
  assert.ok(check({ files: GOOD.filter((f) => f.path !== ENTRY) }).reasons.some((r) => r.includes('entry')));
  assert.ok(check({ files: [...GOOD.filter((f) => !f.path.includes('e2e-spec')), file('apps/api/test/tickets.e2e-spec.ts', 0, 9)] }).reasons.some((r) => r.includes('test')), 'a test that only lost lines does not count');
  for (const p of ['a.spec.ts', 'a.test.ts', 'a.test.tsx', 'a.spec.tsx', 'x.e2e-spec.ts', 'e2e/tests/a.spec.ts']) assert.equal(isTestFile(p), true, p);
  for (const p of ['a.ts', 'spec.ts', 'e2e/support/a.ts', 'a.spec.js']) assert.equal(isTestFile(p), false, p);
});

test('every added line of a plan, a decision or the README carries the mark (a placeholder or a number), blank lines do not need it', () => {
  const mark = markFor({ ...RUN, pr: null });
  const doc = file('docs/plans/phase-2-tickets.md', 3, 0);
  const fine = check({ files: [...GOOD, doc], addedLines: { 'docs/plans/phase-2-tickets.md': [`- changed ${mark}`, '', `| a | b | ${mark} |`] } });
  assert.equal(fine.ok, true, fine.reasons.join(';'));
  assert.equal(check({ files: [...GOOD, doc], addedLines: { 'docs/decisions.md': [`x ${markFor({ ...RUN, pr: 12 })}`] } }).ok, true);
  const missing = check({ files: [...GOOD, doc], addedLines: { 'README.md': ['a line with no mark', `ok ${mark}`] } });
  assert.equal(missing.ok, false);
  assert.ok(missing.reasons.some((r) => r.includes('README.md') && r.includes('1 added')));
  assert.equal(check({ files: [...GOOD, doc], addedLines: { 'docs/plans/x.md': [`a ${markFor({ ticketNumber: 999, runId: RUN.runId, pr: 1 })}`] } }).ok, false, 'a mark of another ticket does not count');
  assert.equal(check({ files: [...GOOD, doc], addedLines: { 'docs/user-manual/sections/a.md': ['no mark needed here'] } }).ok, true);
});

test('the placeholder becomes the number once the pull request exists', () => {
  const mark = markFor({ ...RUN, pr: null });
  assert.ok(mark.endsWith('PR #<x>'));
  const filled = fillPlaceholder(`a ${mark}\nb ${mark}`, 42);
  assert.equal(filled.includes('<x>'), false);
  assert.ok(markPattern(RUN).test(filled));
  assert.ok(filled.endsWith('PR #42'));
});

test('text the employee wrote must not be copied (a 40-character stretch), the screen details may be quoted', () => {
  const details = ['ما كتبه المرسل:', 'عندما أضغط على زر الحفظ في صفحة بيانات الموظف يظهر لي خطأ غريب ولا تحفظ البيانات أبدا', '', 'معلومات الشاشة:', 'الصفحة: التذاكر (/tickets)', 'آخر الطلبات الفاشلة: GET /api/tickets (500)'].join('\n');
  const sensitive = sensitiveOf({ title: 'بلاغ من صفحة «التذاكر»', details });
  assert.ok(sensitive.includes('زر الحفظ') && !sensitive.includes('/api/tickets') && !sensitive.includes('معلومات الشاشة'));
  const leaked = check({ addedLines: { [ENTRY]: ['- Problem: عندما أضغط على زر الحفظ في صفحة بيانات الموظف يظهر لي خطأ غريب'] }, sensitive });
  assert.equal(leaked.ok, false);
  assert.ok(leaked.reasons.some((r) => r.includes(ENTRY)));
  assert.ok(!leaked.reasons.join(' ').includes('زر الحفظ'), 'the reason never carries the text');
  assert.equal(check({ addedLines: { [ENTRY]: ['- Problem: GET /api/tickets answered 500 on the tickets page (/tickets)'] }, sensitive }).ok, true);
  assert.equal(check({ texts: [{ label: 'the pull request body', text: 'Summary: عندما   أضغط على زر الحفظ في صفحة بيانات الموظف يظهر' }], sensitive }).ok, false, 'spaces and case do not hide a copy');
  assert.equal(copiesSource('short note', 'short note appears'), false, 'a trivial text is not a leak');
  assert.equal(copiesSource('the save button shows an odd error', 'the save button shows an odd error'), true, 'a short but real text is matched whole');
  assert.equal(sensitiveOf({ title: 'بلاغ من صفحة «التذاكر»', details: '' }), '');
  assert.ok(sensitiveOf({ title: 'قائمة التذاكر لا تُحمَّل أبدا عند الدخول', details: '' }).includes('لا تُحمَّل'));
});

test('the replies on a ticket count as the employees\' own writing, so a pull request may not copy them', () => {
  const comments = ['الزر لا يحفظ ما كتبته في الخانة الثانية أبدًا', 'جرّبت من متصفح آخر ونفس المشكلة تظهر عندي'];
  const sensitive = sensitiveOf({ title: 'بلاغ من صفحة «التذاكر»', details: '', comments });
  assert.ok(sensitive.includes('جرّبت من متصفح آخر'));
  assert.equal(copiesSource(sensitive, 'Fix: جرّبت من متصفح آخر ونفس المشكلة تظهر عندي'), true);
  assert.equal(sensitiveOf({ title: 'بلاغ من صفحة «التذاكر»', details: '' }), '', 'a brief from an older platform has no replies');
});

test('an ordinary ticket keeps the text after a typed «Screen details:» line as the employee\'s writing (the cut is for report tickets only)', () => {
  const details = ['Please fix the export button on my page', 'Screen details:', 'عندما أضغط على زر التصدير في صفحة الفواتير لا يحدث أي شيء ويبقى الزر معطلا دائما'].join('\n');
  const ordinary = sensitiveOf({ title: 'Export button', details, isReport: false });
  assert.ok(ordinary.includes('زر التصدير'), 'the text after the typed line is still protected');
  assert.equal(copiesSource(ordinary, 'عندما أضغط على زر التصدير في صفحة الفواتير لا يحدث أي شيء ويبقى الزر'), true);
  assert.equal(sensitiveOf({ title: 'Export button', details }).includes('زر التصدير'), false, 'a report ticket (the default) still drops the screen details');
});

test('a reply far down a long brief is protected too (the check covers the whole bounded brief)', () => {
  const comments = Array.from({ length: 20 }, (_, i) => `reply ${i} ` + `filler words number ${i} `.repeat(45));
  const last = 'the very last reply says the invoice total is wrong after the second discount';
  const sensitive = sensitiveOf({ title: 'Invoice total', details: '', isReport: false, comments: [...comments, last] });
  assert.equal(copiesSource(sensitive, `Fix: ${last}`), true);
});

test('secrets, tokens and e-mail addresses are refused in documents and texts', () => {
  for (const text of ['ghp_' + 'a'.repeat(30), 'github_pat_' + 'B'.repeat(40), 'sk-ant-api03-' + 'x'.repeat(20), 'AKIA' + 'A'.repeat(16), '-----BEGIN ' + 'PRIVATE KEY-----', 'a'.repeat(64), 'Bearer ' + 'a'.repeat(30)]) assert.ok(secretFindings(text).length > 0, text.slice(0, 12));
  assert.deepEqual(secretFindings('admin@arweqah.sa'), []);
  assert.deepEqual(secretFindings('admin@arweqah.sa', { emails: true }), ['an e-mail address']);
  assert.deepEqual(secretFindings('3f2b8c1e5d4a4b6c9e7f0a1b2c3d4e5f6a7b8c9d'), [], 'a commit sha is not a secret');
  assert.equal(check({ addedLines: { [ENTRY]: ['owner is someone@example.com'] } }).ok, false);
  assert.equal(check({ addedLines: { 'apps/api/test/a.e2e-spec.ts': ['const email = "admin@arweqah.sa"'] } }).ok, true, 'made-up addresses in tests are fine');
  assert.equal(check({ texts: [{ label: 'the pull request body', text: 'token ' + 'ghp_' + 'z'.repeat(30) }] }).ok, false);
});

test('a documents-only change may carry only the entry and the log', () => {
  const docs = (files) => checkChanges({ kind: 'docs', files, addedLines: {}, limits: LIMITS, run: RUN });
  assert.equal(docs([file(ENTRY, 30, 0), file('docs/problem-fixes-log.md', 2, 0)]).ok, true);
  assert.equal(docs([file(ENTRY, 30, 0), file('README.md', 1, 0)]).ok, false);
  assert.equal(docs([file(ENTRY, 30, 0), file('apps/api/src/a.ts', 1, 0)]).ok, false);
  assert.equal(docs([file('docs/problem-fixes/entries/2026-01-01-t9-deadbeef.md', 5, 0)]).ok, false, 'only this run\'s entry');
  assert.equal(docs([]).ok, false);
});

test('git output is read: numstat and the added lines of a zero-context diff', () => {
  assert.deepEqual(parseNumstat('3\t1\tapps/a.ts\n-\t-\timg.png\n0\t5\tb.ts\n'), [file('apps/a.ts', 3, 1), file('img.png', 0, 0, true), file('b.ts', 0, 5)]);
  const diff = ['diff --git a/x.md b/x.md', '--- a/x.md', '+++ b/x.md', '@@ -1 +1,2 @@', '+one', '+++two', '-old', 'diff --git a/gone.md b/gone.md', '--- a/gone.md', '+++ /dev/null', '@@ -1 +0,0 @@', '-bye'].join('\n');
  assert.deepEqual(parseAddedLines(diff), { 'x.md': ['one', '++two'] });
});
