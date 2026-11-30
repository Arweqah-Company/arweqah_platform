// The workflow's side of the conversation with the platform (docs/plans/phase-10-problem-fix.md, section 4).
// No dependencies. Bodies of requests and answers are never logged: they hold the problem the employee described.
import { createHmac } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE_URL = /^https?:\/\/[A-Za-z0-9.:-]+\/?$/;
export const TOKEN_HEADER = 'x-problem-fix-token';
export const MAX_COMMENT = 4000;

export class PlatformError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'PlatformError';
    this.status = status;
  }
}

export function assertRunId(value) {
  if (typeof value !== 'string' || !UUID.test(value)) throw new PlatformError('run_id must be a UUID');
  return value.toLowerCase();
}

/** The platform's base address without a trailing slash; anything with a path, a query, credentials or odd characters is refused. */
export function assertPlatformUrl(value) {
  if (typeof value !== 'string' || !BASE_URL.test(value)) throw new PlatformError('platform_url must be an http(s) address with a host and no path');
  return value.replace(/\/$/, '');
}

/** What the platform expects: a keyed hash of the run's number with the shared secret (never sent as a workflow input). */
export function token(secret, runId) {
  if (!secret) throw new PlatformError('The shared secret is not set');
  return createHmac('sha256', secret).update(`problem-fix:${runId}`).digest('hex');
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createPlatform({ runId, platformUrl, secret, fetchImpl = globalThis.fetch, timeoutMs = 20_000, retries = 3, backoffMs = 1500 }) {
  const id = assertRunId(runId);
  const base = assertPlatformUrl(platformUrl);
  const headers = { [TOKEN_HEADER]: token(secret, id), Accept: 'application/json' };

  async function call(method, path, body) {
    let last = new PlatformError('The platform did not answer');
    for (let attempt = 0; attempt < retries; attempt += 1) {
      if (attempt > 0) await sleep(backoffMs * attempt);
      try {
        const response = await fetchImpl(`${base}/api/problem-fixes/${id}/${path}`, {
          method,
          headers: body === undefined ? headers : { ...headers, 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
          redirect: 'error',
        });
        if (response.status >= 500) {
          last = new PlatformError(`The platform answered ${response.status}`, response.status);
          continue;
        }
        if (!response.ok) throw new PlatformError(`The platform answered ${response.status}`, response.status);
        return response.status === 204 ? null : await response.json();
      } catch (error) {
        if (error instanceof PlatformError && error.status > 0 && error.status < 500) throw error;
        last = error instanceof PlatformError ? error : new PlatformError('The platform could not be reached');
      }
    }
    throw last;
  }

  return {
    runId: id,
    brief: () => call('GET', 'brief'),
    /** Resolves `{ continue: boolean }`; `false` = the owner stopped the run. */
    progress: (body) => call('POST', 'progress', body),
    result: (body) => call('POST', 'result', { liveDeployFailed: false, ...body }),
  };
}

/** The result body the platform accepts: only the known fields, the comment cut to its limit. */
export function resultBody(input) {
  const body = { outcome: input.outcome, comment: String(input.comment ?? '').slice(0, MAX_COMMENT) };
  for (const key of ['devPrNumber', 'devPrUrl', 'livePrNumber', 'livePrUrl', 'logEntry', 'error']) if (input[key] !== undefined && input[key] !== null && input[key] !== '') body[key] = input[key];
  if (typeof body.error === 'string') body.error = body.error.slice(0, 1000);
  body.liveDeployFailed = input.liveDeployFailed === true;
  return body;
}
