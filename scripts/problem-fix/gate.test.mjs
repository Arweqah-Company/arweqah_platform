import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_CHECKS_GRACE_MS, evaluateChecks, failedChecks, nextStep, openReviewComments, runIdOfLink, tail } from './gate.mjs';

const c = (name, bucket, link = '') => ({ name, bucket, link });

test('the checks pass when every one passed or was skipped (CodeRabbit often skips)', () => {
  assert.equal(evaluateChecks([c('quality', 'pass'), c('CodeRabbit', 'skipping')], 0), 'pass');
});

test('one failure or cancellation fails them, even while others are still running', () => {
  assert.equal(evaluateChecks([c('a', 'pass'), c('b', 'fail'), c('c', 'pending')], 0), 'fail');
  assert.equal(evaluateChecks([c('a', 'cancel')], 0), 'fail');
  assert.deepEqual(failedChecks([c('a', 'pass'), c('b', 'fail'), c('c', 'cancel')]).map((x) => x.name), ['b', 'c']);
});

test('a running check keeps the gate waiting', () => {
  assert.equal(evaluateChecks([c('a', 'pass'), c('b', 'pending')], 10 * 60_000), 'pending');
});

test('a pull request with no check passes only after two minutes (documents-only changes have none)', () => {
  assert.equal(evaluateChecks([], 0), 'pending');
  assert.equal(evaluateChecks([], NO_CHECKS_GRACE_MS - 1), 'pending');
  assert.equal(evaluateChecks([], NO_CHECKS_GRACE_MS), 'pass');
});

test('the run number is read from a check link', () => {
  assert.equal(runIdOfLink('https://github.com/a/b/actions/runs/46397563167/job/141775351785'), '46397563167');
  assert.equal(runIdOfLink('https://coderabbit.ai'), null);
  assert.equal(runIdOfLink(undefined), null);
});

const thread = (login, over = {}) => ({ isResolved: false, isOutdated: false, comments: { nodes: [{ databaseId: 7, author: { login }, body: 'Please guard this', path: 'a.ts', line: 3 }] }, ...over });

test('only open CodeRabbit comments we have not answered are listed', () => {
  assert.deepEqual(openReviewComments([thread('coderabbitai')]), [{ id: 7, path: 'a.ts', line: 3, body: 'Please guard this' }]);
  assert.deepEqual(openReviewComments([thread('someone-else')]), []);
  assert.deepEqual(openReviewComments([thread('coderabbitai', { isResolved: true })]), []);
  assert.deepEqual(openReviewComments([thread('coderabbitai', { isOutdated: true })]), []);
  assert.deepEqual(openReviewComments([thread('coderabbitai')], [7]), []);
  assert.deepEqual(openReviewComments([{ isResolved: false, isOutdated: false, comments: { nodes: [] } }]), []);
});

test('two rounds of fixes, then it stops', () => {
  const open = [{ id: 1 }];
  assert.equal(nextStep({ verdict: 'pending', openComments: [], round: 1, lastRound: 3 }), 'wait');
  assert.equal(nextStep({ verdict: 'pass', openComments: [], round: 1, lastRound: 3 }), 'pass');
  assert.equal(nextStep({ verdict: 'fail', openComments: [], round: 1, lastRound: 3 }), 'fix');
  assert.equal(nextStep({ verdict: 'pass', openComments: open, round: 2, lastRound: 3 }), 'fix');
  assert.equal(nextStep({ verdict: 'fail', openComments: [], round: 3, lastRound: 3 }), 'stop');
  assert.equal(nextStep({ verdict: 'pass', openComments: open, round: 3, lastRound: 3 }), 'stop');
  assert.equal(nextStep({ verdict: 'fail', openComments: [], round: 1, lastRound: 1 }), 'stop', 'the live gate has no fix round');
});

test('a log is cut to its end', () => {
  assert.equal(tail('a\nb\nc', 2), 'b\nc');
  assert.equal(tail('x'.repeat(100), 10, 5), 'xxxxx');
});
