import { http, HttpResponse, type RequestHandler } from 'msw';

/** Records every body a form sends to one path, so a test can tell that «save» sent nothing. */
export function record(method: 'post' | 'put', path: string): { calls: unknown[]; handler: RequestHandler } {
  const calls: unknown[] = [];
  const handler = http[method](path, async ({ request }) => { calls.push(await request.json().catch(() => null)); return HttpResponse.json({}); });
  return { calls, handler };
}
