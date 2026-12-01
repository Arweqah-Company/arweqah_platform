import { CorePermission, type TicketListItemDto } from '@arweqah-platform/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { fixRun, fixState, serveFix as serve } from './problem-fix-fixtures';
import { TicketRowFix } from './problem-fix-row';

vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

const ROW = { id: 't1', number: 42, title: 'The list does not load', canFix: true } as TicketListItemDto;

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
    await screen.findByRole('button', { name: 'ابدأ الحل' });
    const dialog = screen.getByRole('dialog');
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
    await screen.findByRole('button', { name: 'ابدأ الحل' });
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

describe('The row dialog: the run it started, loading and the live key (FR-247, FR-249)', () => {
  it('does not report «no longer available» for the run this very confirmation just started', async () => {
    let started = false;
    const active = fixRun({ status: 'queued' });
    serve(fixState());
    server.use(
      http.get('*/api/tickets/t1/claude-fix', () => HttpResponse.json(started ? fixState({ available: false, reason: 'active', active, runs: [active] }) : fixState())),
      http.post('*/api/tickets/t1/claude-fix', () => { started = true; return HttpResponse.json(active, { status: 201 }); }),
    );
    vi.mocked(toast.error).mockClear();
    renderPage(<TicketRowFix ticket={ROW} />);
    fireEvent.click(await screen.findByRole('button', { name: 'حلّ بـ Claude' }));
    await screen.findByRole('button', { name: 'ابدأ الحل' });
    fireEvent.click(screen.getByRole('button', { name: 'ابدأ الحل' }));
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 100)); // the refetch after the start reports the new run: that is not «unavailable»
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('shows an error with a retry when the check itself fails, and neither closes nor says «no longer available»', async () => {
    let failing = true;
    serve(fixState());
    server.use(http.get('*/api/tickets/t1/claude-fix', () => (failing ? HttpResponse.json({ message: 'down' }, { status: 500 }) : HttpResponse.json(fixState()))));
    vi.mocked(toast.error).mockClear();
    renderPage(<TicketRowFix ticket={ROW} />);
    fireEvent.click(await screen.findByRole('button', { name: 'حلّ بـ Claude' }));
    const retry = await within(await screen.findByRole('dialog')).findByRole('button', { name: 'إعادة المحاولة' });
    expect(toast.error).not.toHaveBeenCalled();
    failing = false;
    fireEvent.click(retry);
    expect(await screen.findByRole('button', { name: 'ابدأ الحل' })).toBeInTheDocument();
  });

  it('shows a loading dialog while it asks whether the fix is available', async () => {
    serve(fixState());
    server.use(http.get('*/api/tickets/t1/claude-fix', async () => { await new Promise((resolve) => setTimeout(resolve, 150)); return HttpResponse.json(fixState()); }));
    renderPage(<TicketRowFix ticket={ROW} />);
    fireEvent.click(await screen.findByRole('button', { name: 'حلّ بـ Claude' }));
    expect(await screen.findByRole('status')).toHaveTextContent('جارٍ التحقق من إمكانية الحل التلقائي');
    await screen.findByRole('button', { name: 'ابدأ الحل' });
  });

  it('refuses a person without tickets.fix_live a start in «dev and live» mode (FR-249): says why and keeps the button off', async () => {
    serve(fixState({ mode: 'dev_and_live' }), [CorePermission.TicketsFixWithClaude, CorePermission.TicketsFixWithClaudeView]);
    renderPage(<TicketRowFix ticket={ROW} />);
    fireEvent.click(await screen.findByRole('button', { name: 'حلّ بـ Claude' }));
    await screen.findByRole('button', { name: 'ابدأ الحل' });
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/لا يبدأه إلا المالك/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'ابدأ الحل' })).toBeDisabled();
  });
});
