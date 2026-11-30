import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prBody, publicText, validateOutcome, validateRound } from './outcome.mjs';

const GOOD = { kind: 'code_fix', title: 'Ticket list 500', summary: 'Guard the missing desk id.', commentAr: 'تم إصلاح المشكلة.', problem: 'p', rootCause: 'r', fix: 'f', verification: { testName: 'a › b', before: 'fails', after: 'passes' }, docChanges: [{ file: 'x.md', old: 'a', new: 'b' }, 'bad'] };

test('a complete outcome is accepted and cleaned', () => {
  const result = validateOutcome(GOOD);
  assert.equal(result.ok, true);
  assert.equal(result.value.docChanges.length, 1);
  assert.equal(result.value.verification.others, '');
});

test('what is missing is named', () => {
  assert.deepEqual(validateOutcome(null), { ok: false, reasons: ['outcome.json is not an object'] });
  assert.ok(validateOutcome({ ...GOOD, kind: 'other' }).reasons.some((r) => r.includes('kind')));
  assert.ok(validateOutcome({ ...GOOD, title: ' ' }).reasons.includes('title is missing'));
  assert.ok(validateOutcome({ ...GOOD, commentAr: '' }).reasons.includes('commentAr is missing'));
  assert.ok(validateOutcome({ ...GOOD, verification: {} }).reasons.includes('verification.testName is missing'));
  assert.ok(validateOutcome({ kind: 'needs_human', title: 't', summary: 's' }).reasons.includes('reason is missing'));
  assert.equal(validateOutcome({ kind: 'needs_human', title: 't', summary: 's', reason: 'needs a migration' }).ok, true);
  assert.equal(validateOutcome({ kind: 'no_code', title: 't', summary: 's', commentAr: 'x' }).ok, true, 'an explanation needs no test');
});

test('review replies keep only well-formed answers', () => {
  assert.deepEqual(validateRound({ replies: [{ commentId: 5, text: ' not real ' }, { commentId: 'x', text: 'a' }, { commentId: 6, text: '' }, null] }), [{ commentId: 5, text: 'not real' }]);
  assert.deepEqual(validateRound(undefined), []);
});

test('public text has no mention, no angle bracket and one line', () => {
  assert.equal(publicText('ping @owner <b>x</b>\nnext'), 'ping (at)owner bx/b next');
  assert.equal(publicText('x'.repeat(300), 10), 'xxxxxxxxxx');
});

test('the pull request body is technical, mentions the run and carries the trailer', () => {
  const run = { ticketLabel: 'TKT-000123', run8: '3f2b8c1e' };
  const body = prBody({ run, outcome: validateOutcome(GOOD).value, mode: 'dev_only', entry: 'docs/problem-fixes/entries/e.md', trailer: 'Problem-Fix-Run: abc' });
  for (const part of ['## Summary', 'Guard the missing desk id.', 'Test that failed first: `a › b`', 'Before the fix: fails', 'ticket TKT-000123', 'run `3f2b8c1e`', 'Problem-Fix-Run: abc']) assert.ok(body.includes(part), part);
  assert.ok(!body.includes('تم إصلاح'), 'the Arabic answer for the employee is not in the public text');
});
