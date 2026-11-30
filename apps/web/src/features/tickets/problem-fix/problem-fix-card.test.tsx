import type { ProblemFixTicketDto } from '@arweqah-platform/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { me, server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { POLL_MS, pollInterval } from './api';
import { FIX_KEYS, FIX_TICKET, fixRun, fixState } from './problem-fix-fixtures';
import { ProblemFixCard } from './problem-fix-card';

const grants = (keys: string[]) => keys.map((key) => ({ key, scope: 'all' as const }));

function serve(state: ProblemFixTicketDto, keys: string[] = FIX_KEYS) {
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me(grants(keys)))),
    http.get('*/api/tickets/t1/claude-fix', () => HttpResponse.json(state)),
  );
}

const open = () => renderPage(<ProblemFixCard ticket={FIX_TICKET} />);

describe('The automatic fix card (FR-239)', () => {
  it('shows the steps of the run now working, marks the current one and says who started it and when', async () => {
    const run = fixRun({ status: 'dev_pr_open', devPrNumber: 12, devPrUrl: 'https://github.com/Acme/platform/pull/12' });
    serve(fixState({ active: run, runs: [run] }));
    open();
    const steps = await screen.findByRole('list', { name: 'خطوات الحل' });
    const current = within(steps).getAllByRole('listitem').find((li) => li.getAttribute('aria-current') === 'step');
    expect(current).toHaveTextContent('طلب دمج في dev');
    expect(within(steps).getAllByRole('listitem')).toHaveLength(5);
    expect(within(steps).getByText('دُمج في dev').closest('li')).toHaveTextContent('ينتظر');
    expect(screen.getByText('Sara Ahmed')).toBeInTheDocument();
    expect(screen.getByText(/2026-12-01.*14:30/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /طلب الدمج في dev #12/ })).toHaveAttribute('href', 'https://github.com/Acme/platform/pull/12');
  });

  it('shows only the steps the mode reaches: four in the trial mode, seven when live is included', async () => {
    const trial = fixRun({ mode: 'dry_run', status: 'fixing' });
    serve(fixState({ active: trial, runs: [trial], mode: 'dry_run' }));
    const view = open();
    expect(within(await screen.findByRole('list', { name: 'خطوات الحل' })).getAllByRole('listitem')).toHaveLength(4);
    view.unmount();
    const live = fixRun({ mode: 'dev_and_live', status: 'live_pr_open', devPrNumber: 12, devPrUrl: 'https://github.com/Acme/platform/pull/12', livePrNumber: 13, livePrUrl: 'https://github.com/Acme/platform/pull/13' });
    serve(fixState({ active: live, runs: [live], mode: 'dev_and_live' }));
    open();
    expect(within(await screen.findByRole('list', { name: 'خطوات الحل' })).getAllByRole('listitem')).toHaveLength(7);
    expect(await screen.findByRole('link', { name: /طلب الدمج في LIVE #13/ })).toBeInTheDocument();
  });

  it('shows a finished run as solved with every step done, the run record, and no stop button', async () => {
    const run = fixRun({ status: 'completed', outcome: 'code_fix', finishedAt: '2026-12-01T12:10:00.000Z', devPrNumber: 12, devPrUrl: 'https://github.com/Acme/platform/pull/12', logEntry: 'docs/problem-fixes/entries/2026-12-01-t42-abcd1234.md' });
    serve(fixState({ available: false, reason: 'closed', active: null, runs: [run] }));
    open();
    const steps = await screen.findByRole('list', { name: 'خطوات الحل' });
    expect(within(steps).getAllByText('تمّ')).toHaveLength(5);
    expect(screen.getAllByText('تم الحل').length).toBeGreaterThan(0);
    expect(screen.getByText('docs/problem-fixes/entries/2026-12-01-t42-abcd1234.md')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إيقاف' })).not.toBeInTheDocument();
  });

  it('says why a run stopped, and marks the step where it stopped', async () => {
    const run = fixRun({ status: 'needs_human', outcome: 'needs_human', finishedAt: '2026-12-01T12:10:00.000Z', error: 'الإصلاح يمسّ هجرة', devPrNumber: 12, devPrUrl: 'https://github.com/Acme/platform/pull/12' });
    serve(fixState({ runs: [run] }));
    open();
    expect(await screen.findByText('سبب الوقوف')).toBeInTheDocument();
    expect(screen.getByText('الإصلاح يمسّ هجرة')).toBeInTheDocument();
    expect(screen.getByText('توقف هنا')).toBeInTheDocument();
  });

  it('keeps the earlier tries in a closed list under the current one', async () => {
    const now = fixRun({ id: 'r2', status: 'fixing' });
    const earlier = fixRun({ id: 'r1', status: 'failed', outcome: 'failed', finishedAt: '2026-12-01T11:50:00.000Z' });
    serve(fixState({ active: now, runs: [now, earlier] }));
    open();
    const summary = await screen.findByText('محاولة سابقة (1)');
    expect(summary.closest('details')).not.toHaveAttribute('open');
    expect(within(summary.closest('details') as HTMLElement).getByText('فشل', { selector: 'span.rounded-full' })).toBeInTheDocument();
  });

  it('stops the run only after a confirmation that says a merge already made stays', async () => {
    const run = fixRun({ status: 'fixing' });
    const stopped: string[] = [];
    serve(fixState({ active: run, runs: [run] }));
    server.use(http.post('*/api/tickets/t1/claude-fix/r1/stop', () => { stopped.push('r1'); return HttpResponse.json({ ...run, status: 'cancelled' }); }));
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'إيقاف' }));
    expect(screen.getByText(/أي دمج تم قبل الإيقاف يبقى/)).toBeInTheDocument();
    expect(stopped).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'أوقف التشغيل' }));
    await vi.waitFor(() => expect(stopped).toEqual(['r1']));
  });

});

describe('Who sees the card, and how it stays fresh (FR-239)', () => {
  it('hides the stop button from someone without its key, and the card from someone without the view key', async () => {
    const run = fixRun({ status: 'fixing' });
    serve(fixState({ active: run, runs: [run] }), [FIX_KEYS[1] as string]);
    const view = open();
    await screen.findByRole('list', { name: 'خطوات الحل' });
    expect(screen.queryByRole('button', { name: 'إيقاف' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حلّ بـ Claude' })).not.toBeInTheDocument();
    view.unmount();
    serve(fixState({ active: run, runs: [run] }), []);
    open();
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('region', { name: 'الحل التلقائي' })).not.toBeInTheDocument();
  });

  it('shows nothing on a ticket that is not a report and never had a run', async () => {
    serve(fixState({ available: false, reason: 'not_a_report' }));
    open();
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('region', { name: 'الحل التلقائي' })).not.toBeInTheDocument();
  });

  it('asks again every 15 seconds only while a run is active', () => {
    expect(pollInterval(fixState({ active: fixRun() }))).toBe(POLL_MS);
    expect(POLL_MS).toBe(15_000);
    expect(pollInterval(fixState({ active: null, runs: [fixRun({ status: 'completed' })] }))).toBe(false);
    expect(pollInterval(undefined)).toBe(false);
  });
});

describe('The start button and its confirmation (FR-235)', () => {
  it('shows the button only while the API says the fix is available and the key is held', async () => {
    serve(fixState({ available: true }));
    const view = open();
    expect(await screen.findByRole('button', { name: 'حلّ بـ Claude' })).toBeInTheDocument();
    view.unmount();
    serve(fixState({ available: false, reason: 'active', active: fixRun(), runs: [fixRun()] }));
    open();
    await screen.findByRole('list', { name: 'خطوات الحل' });
    expect(screen.queryByRole('button', { name: 'حلّ بـ Claude' })).not.toBeInTheDocument();
  });

  it.each([
    ['dry_run', /دون أي دمج أو نشر/],
    ['dev_only', /يُدمج الإصلاح في dev ويُنشر على بيئة التجربة/],
    ['dev_and_live', /ثم في الإنتاج \(LIVE\)/],
  ] as const)('says in plain words what the %s mode does, before the person confirms', async (mode, wording) => {
    serve(fixState({ mode }));
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'حلّ بـ Claude' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('حلّ التذكرة TKT-000042 بـ Claude')).toBeInTheDocument();
    expect(within(dialog).getByText('The list does not load')).toBeInTheDocument();
    expect(within(dialog).getByText(wording)).toBeInTheDocument();
  });

  it('starts only when «Start the fix» is pressed, then closes and refreshes', async () => {
    const started: string[] = [];
    serve(fixState());
    server.use(http.post('*/api/tickets/t1/claude-fix', () => { started.push('t1'); return HttpResponse.json(fixRun({ status: 'queued' }), { status: 201 }); }));
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'حلّ بـ Claude' }));
    expect(started).toEqual([]);
    fireEvent.click(await screen.findByRole('button', { name: 'ابدأ الحل' }));
    await vi.waitFor(() => expect(started).toEqual(['t1']));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the refusal of the API inside the confirmation and keeps it open', async () => {
    serve(fixState());
    server.use(http.post('*/api/tickets/t1/claude-fix', () => HttpResponse.json({ statusCode: 422, code: 'PROBLEM_FIX_DAILY_LIMIT', message: 'The number of automatic fixes allowed for today is used up' }, { status: 422 })));
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'حلّ بـ Claude' }));
    fireEvent.click(await screen.findByRole('button', { name: 'ابدأ الحل' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
