import { CorePermission, type ProblemFixTicketDto, type TicketListItemDto } from '@arweqah-platform/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import { me, server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { FIX_KEYS, fixRun, fixState } from './problem-fix-fixtures';
import { TicketRowFix } from './problem-fix-row';

vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

const grants = (keys: string[]) => keys.map((key) => ({ key, scope: 'all' as const }));
const ROW = { id: 't1', number: 42, title: 'The list does not load', canFix: true } as TicketListItemDto;

function serve(state: ProblemFixTicketDto, keys: string[] = FIX_KEYS) {
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me(grants(keys)))),
    http.get('*/api/tickets/t1/claude-fix', () => HttpResponse.json(state)),
  );
}

describe('The «Solve with Claude» icon on a ticket row (FR-247)', () => {
  it('shows the icon only when the API marks the row and the person holds both keys', async () => {
    serve(fixState());
    const marked = renderPage(<TicketRowFix ticket={ROW} />);
    expect(await screen.findByRole('button', { name: 'حلّ بـ Claude' })).toBeInTheDocument();
    marked.unmount();
    renderPage(<TicketRowFix ticket={{ ...ROW, canFix: false }} />);
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'حلّ بـ Claude' })).not.toBeInTheDocument());
  });

  it.each([
    ['without the start key', [CorePermission.TicketsFixWithClaudeView]],
    ['without the view key (the mode is read with it)', [CorePermission.TicketsFixWithClaude]],
  ])('hides the icon %s', async (_name, keys) => {
    serve(fixState(), keys);
    renderPage(<TicketRowFix ticket={ROW} />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('button', { name: 'حلّ بـ Claude' })).not.toBeInTheDocument();
  });

  it('asks for the run only when the icon is pressed, then shows the confirmation with the mode in plain words', async () => {
    const asked: string[] = [];
    serve(fixState({ mode: 'dev_and_live' }));
    server.use(http.get('*/api/tickets/t1/claude-fix', () => { asked.push('t1'); return HttpResponse.json(fixState({ mode: 'dev_and_live' })); }));
    renderPage(<TicketRowFix ticket={ROW} />);
    const icon = await screen.findByRole('button', { name: 'حلّ بـ Claude' });
    expect(asked).toEqual([]);
    fireEvent.click(icon);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('حلّ التذكرة TKT-000042 بـ Claude')).toBeInTheDocument();
    expect(within(dialog).getByText(/ثم في الإنتاج \(LIVE\)/)).toBeInTheDocument();
    expect(asked).toEqual(['t1']);
  });

  it('starts the run from the confirmation, and not before', async () => {
    const started: string[] = [];
    serve(fixState());
    server.use(http.post('*/api/tickets/t1/claude-fix', () => { started.push('t1'); return HttpResponse.json(fixRun({ status: 'queued' }), { status: 201 }); }));
    renderPage(<TicketRowFix ticket={ROW} />);
    fireEvent.click(await screen.findByRole('button', { name: 'حلّ بـ Claude' }));
    await screen.findByRole('dialog');
    expect(started).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'ابدأ الحل' }));
    await vi.waitFor(() => expect(started).toEqual(['t1']));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows no confirmation when the fix is no longer available, and says so', async () => {
    serve(fixState({ available: false, reason: 'active', active: fixRun(), runs: [fixRun()] }));
    renderPage(<TicketRowFix ticket={ROW} />);
    fireEvent.click(await screen.findByRole('button', { name: 'حلّ بـ Claude' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/لم يعد الحل التلقائي متاحًا/)));
  });
});
