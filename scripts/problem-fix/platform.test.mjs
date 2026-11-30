import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { PlatformError, assertPlatformUrl, assertRunId, createPlatform, resultBody, token } from './platform.mjs';

const RUN = '3f2b8c1e-5d4a-4b6c-9e7f-0a1b2c3d4e5f';

test('the token is the hex HMAC-SHA256 of «problem-fix:<run>» with the shared secret', () => {
  assert.equal(token('secret', RUN), createHmac('sha256', 'secret').update(`problem-fix:${RUN}`).digest('hex'));
  assert.notEqual(token('secret', RUN), token('other', RUN));
  assert.throws(() => token('', RUN), PlatformError);
});

test('the run id must be a uuid and the address a plain http(s) host', () => {
  assert.equal(assertRunId(RUN.toUpperCase()), RUN);
  for (const bad of ['', 'abc', `${RUN}; rm -rf /`, undefined, 42]) assert.throws(() => assertRunId(bad), PlatformError, String(bad));
  assert.equal(assertPlatformUrl('https://portal.example.com/'), 'https://portal.example.com');
  assert.equal(assertPlatformUrl('http://localhost:3000'), 'http://localhost:3000');
  for (const bad of ['ftp://x.com', 'https://x.com/path', 'https://user:pw@x.com', 'https://x.com?a=1', 'javascript:alert(1)', 'https://x.com/ y', '']) assert.throws(() => assertPlatformUrl(bad), PlatformError, bad);
});

function fake(answers) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const next = answers.shift();
    if (next instanceof Error) throw next;
    return { ok: next.status < 400, status: next.status, json: async () => next.body ?? null };
  };
  return { calls, fetchImpl };
}

test('every call carries the token and goes to the run\'s own route', async () => {
  const { calls, fetchImpl } = fake([{ status: 200, body: { continue: true } }, { status: 204 }]);
  const platform = createPlatform({ runId: RUN, platformUrl: 'https://portal.example.com/', secret: 's', fetchImpl, backoffMs: 0 });
  assert.deepEqual(await platform.progress({ stage: 'fixing', githubRunId: 7 }), { continue: true });
  assert.equal(await platform.result({ outcome: 'no_code', comment: 'x' }), null);
  assert.equal(calls[0].url, `https://portal.example.com/api/problem-fixes/${RUN}/progress`);
  assert.equal(calls[0].init.headers['x-problem-fix-token'], token('s', RUN));
  assert.equal(calls[1].url, `https://portal.example.com/api/problem-fixes/${RUN}/result`);
  assert.deepEqual(JSON.parse(calls[1].init.body), { liveDeployFailed: false, outcome: 'no_code', comment: 'x' });
});

test('a server error is tried again, a refusal is not, and the message never carries the answer', async () => {
  const retry = fake([{ status: 503 }, new Error('boom with secret text'), { status: 200, body: { runId: RUN } }]);
  const platform = createPlatform({ runId: RUN, platformUrl: 'https://p.example.com', secret: 's', fetchImpl: retry.fetchImpl, backoffMs: 0 });
  assert.deepEqual(await platform.brief(), { runId: RUN });
  assert.equal(retry.calls.length, 3);

  const refused = fake([{ status: 401, body: { message: 'ticket text here' } }, { status: 200, body: {} }]);
  const again = createPlatform({ runId: RUN, platformUrl: 'https://p.example.com', secret: 's', fetchImpl: refused.fetchImpl, backoffMs: 0 });
  await assert.rejects(() => again.brief(), (error) => error.status === 401 && !error.message.includes('ticket text'));
  assert.equal(refused.calls.length, 1);

  const down = fake([{ status: 500 }, { status: 502 }, new Error('x')]);
  const dead = createPlatform({ runId: RUN, platformUrl: 'https://p.example.com', secret: 's', fetchImpl: down.fetchImpl, backoffMs: 0 });
  await assert.rejects(() => dead.brief(), PlatformError);
});

test('the result body keeps only the known fields, cuts the texts and defaults the deploy flag', () => {
  const body = resultBody({ outcome: 'code_fix', comment: 'ك'.repeat(5000), devPrNumber: 4, devPrUrl: 'https://github.com/a/b/pull/4', error: 'e'.repeat(2000), stray: 'x', livePrNumber: null });
  assert.equal(body.comment.length, 4000);
  assert.equal(body.error.length, 1000);
  assert.equal(body.liveDeployFailed, false);
  assert.equal('stray' in body, false);
  assert.equal('livePrNumber' in body, false);
  assert.equal(resultBody({ outcome: 'code_fix', liveDeployFailed: true }).liveDeployFailed, true);
});
