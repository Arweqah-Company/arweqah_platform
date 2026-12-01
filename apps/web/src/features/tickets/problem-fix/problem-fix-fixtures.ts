import { http, HttpResponse } from 'msw';
import { me, server } from '../../../../test/msw';
import { CorePermission, type ProblemFixRunDto, type ProblemFixTicketDto, type TicketDto } from '@arweqah-platform/shared';

export const FIX_TICKET = { id: 't1', number: 42, title: 'The list does not load' } as TicketDto;

export const FIX_KEYS = [CorePermission.TicketsFixWithClaude, CorePermission.TicketsFixWithClaudeView, CorePermission.TicketsFixWithClaudeStop, CorePermission.TicketsFixLive];

/** A run as the API sends it; the starter is the owner. */
export const fixRun = (over: Partial<ProblemFixRunDto> = {}): ProblemFixRunDto => ({
  id: 'r1', ticketId: 't1', mode: 'dev_only', status: 'fixing', startedById: 'u1', startedByName: 'Sara Ahmed', startedAt: '2026-12-01T11:30:00.000Z', finishedAt: null,
  devPrNumber: null, devPrUrl: null, livePrNumber: null, livePrUrl: null, outcome: null, comment: null, logEntry: null, error: null, ...over,
});

export const fixState = (over: Partial<ProblemFixTicketDto> = {}): ProblemFixTicketDto => ({ available: true, reason: null, mode: 'dev_only', active: null, runs: [], ...over });

const grants = (keys: string[]) => keys.map((key) => ({ key, scope: 'all' as const }));

/** The API a ticket's fix card or row icon asks: who the person is (their keys) and the state of the fix of ticket `t1`. */
export function serveFix(state: ProblemFixTicketDto, keys: string[] = FIX_KEYS) {
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me(grants(keys)))),
    http.get('*/api/tickets/t1/claude-fix', () => HttpResponse.json(state)),
  );
}
