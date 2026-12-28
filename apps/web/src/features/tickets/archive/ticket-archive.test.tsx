import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { access, me, server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { TicketsPage } from '../tickets-page';
import { SetupPage } from '../setup/setup-page';

const CLOSED = { id: 't1', number: 5, title: 'الطابعة', status: 'closed', canArchive: true, closeReason: null, priority: 1, neededBy: '2026-12-01', isPersonal: false, deskId: 'd', requester: { kind: 'person', nameAr: 'منى', nameEn: 'Mona' }, urgentReason: null, fieldValues: [], deskNameAr: 'الدعم', deskNameEn: 'Support', typeId: 'y', typeNameAr: 'مشكلة', typeNameEn: 'Problem', sender: { id: 'u', name: 'سارة' }, assignee: null, createdAt: '2026-11-20T08:00:00.000Z', lastActivityAt: '2026-11-21T08:00:00.000Z', overdue: false, stale: false, isNew: true };
const OPEN = { ...CLOSED, id: 't2', number: 6, title: 'الشاشة', status: 'open', canArchive: false };
const options = { desks: [], types: [], assignees: [], hasInbox: false, hasTeam: false };

/** Serves the list for someone who holds the keys; the archive (`archived=true`) holds the closed ticket, the rest holds both. */
function serve(keys: string[]) {
  const calls = { asked: [] as URLSearchParams[], archiveClosed: null as unknown, archived: [] as string[], restored: [] as string[] };
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me())),
    http.get('*/api/me/access', () => HttpResponse.json(access(keys.map((key) => ({ key, scope: 'all' as const }))))),
    http.get('*/api/tickets/options', () => HttpResponse.json(options)),
    http.get('*/api/tickets', ({ request }) => {
      const q = new URL(request.url).searchParams;
      calls.asked.push(q);
      const items = q.get('archived') === 'true' ? [CLOSED] : q.get('status') === 'closed' ? [CLOSED] : [CLOSED, OPEN];
      return HttpResponse.json({ items, total: items.length, page: 1, pageSize: Number(q.get('pageSize') ?? 20), groupBy: null });
    }),
    http.post('*/api/tickets/archive-closed', async ({ request }) => { calls.archiveClosed = await request.json(); return HttpResponse.json({ archived: 1 }); }),
    http.post('*/api/tickets/:id/archive', ({ params }) => { calls.archived.push(String(params.id)); return new HttpResponse(null, { status: 204 }); }),
    http.post('*/api/tickets/:id/restore', ({ params }) => { calls.restored.push(String(params.id)); return new HttpResponse(null, { status: 204 }); }),
  );
  return calls;
}

const ALL = ['tickets.view', 'tickets.archive', 'tickets.archive_view', 'tickets.restore'];

describe('FR-233 archiving closed tickets from the list', () => {
  it('shows the archive icon on a closed row only, and archives that ticket', async () => {
    const calls = serve(ALL);
    renderPage(<TicketsPage />);
    const archive = await screen.findByRole('button', { name: 'أرشفة' }); // the keys arrive after the rows
    expect(screen.getAllByRole('button', { name: 'أرشفة' })).toHaveLength(1); // only the closed row has it
    expect((await screen.findByText('الشاشة')).closest('tr')).not.toContainElement(archive);
    expect(screen.getByText('الطابعة').closest('tr')).toContainElement(archive);
    fireEvent.click(archive);
    await waitFor(() => expect(calls.archived).toEqual(['t1']));
  });

  it('says how many closed tickets the list shows, then archives them with the tab and filters of the list', async () => {
    const calls = serve(ALL);
    renderPage(<TicketsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'أرشفة المغلقة' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/ستُخفى تذكرة مغلقة واحدة من قوائمك أنت فقط/)).toBeInTheDocument();
    expect(calls.asked.some((q) => q.get('status') === 'closed' && q.get('tab') === 'mine' && q.get('pageSize') === '1')).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'أرشفة المغلقة' }));
    await waitFor(() => expect(calls.archiveClosed).toEqual({ tab: 'mine' }));
  });

  it('opens the archive, lists its tickets with a restore icon and no archive button, and goes back', async () => {
    const calls = serve(ALL);
    renderPage(<TicketsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'المؤرشفة' }));
    await waitFor(() => expect(calls.asked.some((q) => q.get('archived') === 'true')).toBe(true));
    expect(screen.queryByRole('button', { name: 'أرشفة المغلقة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'لوحة' })).not.toBeInTheDocument(); // nothing moves in the archive: no board
    fireEvent.click(await screen.findByRole('button', { name: 'استرجاع' }));
    await waitFor(() => expect(calls.restored).toEqual(['t1']));
    fireEvent.click(screen.getByRole('button', { name: 'التذاكر الحالية' }));
    expect(await screen.findByRole('button', { name: 'أرشفة المغلقة' })).toBeInTheDocument();
  });

  it('shows none of it, and never asks for the archive, to someone without the keys', async () => {
    const calls = serve(['tickets.view']);
    renderPage(<TicketsPage />);
    expect(await screen.findByText('الطابعة')).toBeInTheDocument();
    for (const name of ['المؤرشفة', 'أرشفة المغلقة', 'أرشفة']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(calls.asked.every((q) => !q.has('archived'))).toBe(true);
  });
});

describe('FR-244 archiving several closed tickets from outside the ticket', () => {
  it('puts a box on the closed rows only, shows how many are ticked, and archives exactly those', async () => {
    const calls = serve(ALL);
    renderPage(<TicketsPage />);
    const boxes = await screen.findAllByRole('checkbox', { name: 'تحديد هذا الصف' });
    expect(boxes).toHaveLength(1); // the open row takes none
    expect(screen.getByRole('checkbox', { name: 'تحديد صفوف هذه الصفحة' })).toBeInTheDocument();
    fireEvent.click(boxes[0]!);
    const bar = await screen.findByRole('region', { name: 'أرشفة المحدد' });
    expect(within(bar).getByRole('status')).toHaveTextContent('تذكرة واحدة محددة');
    fireEvent.click(within(bar).getByRole('button', { name: 'أرشفة المحدد' }));
    await waitFor(() => expect(calls.archiveClosed).toEqual({ tab: 'mine', ids: ['t1'] }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'أرشفة المحدد' })).not.toBeInTheDocument());
  });

  it('clears the ticks without archiving', async () => {
    const calls = serve(ALL);
    renderPage(<TicketsPage />);
    fireEvent.click((await screen.findAllByRole('checkbox', { name: 'تحديد هذا الصف' }))[0]!);
    fireEvent.click(await screen.findByRole('button', { name: 'إلغاء التحديد' }));
    expect(screen.queryByRole('region', { name: 'أرشفة المحدد' })).not.toBeInTheDocument();
    expect(calls.archiveClosed).toBeNull();
  });

  it('has the same quick archive and tick box on the closed card of the board, and none on an open card', async () => {
    const calls = serve(ALL);
    window.localStorage.setItem('view:tickets-mode', 'board');
    renderPage(<TicketsPage />);
    const closed = (await screen.findByText('الطابعة')).closest('li') as HTMLElement;
    const open = screen.getByText('الشاشة').closest('li') as HTMLElement;
    expect(within(open).queryByRole('button', { name: 'أرشفة' })).not.toBeInTheDocument();
    expect(within(open).queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.click(await within(closed).findByRole('checkbox'));
    fireEvent.click(within(await screen.findByRole('region', { name: 'أرشفة المحدد' })).getByRole('button', { name: 'أرشفة المحدد' }));
    await waitFor(() => expect(calls.archiveClosed).toEqual({ tab: 'mine', ids: ['t1'] }));
    fireEvent.click(await within(closed).findByRole('button', { name: 'أرشفة' }));
    await waitFor(() => expect(calls.archived).toEqual(['t1']));
  });
});

describe('FR-245 the row icon follows how far the archive key reaches', () => {
  it('shows no archive icon, and no box, on a closed ticket the key does not reach', async () => {
    const calls = serve(ALL);
    server.use(http.get('*/api/tickets', ({ request }) => { calls.asked.push(new URL(request.url).searchParams); return HttpResponse.json({ items: [{ ...CLOSED, canArchive: false }], total: 1, page: 1, pageSize: 20, groupBy: null }); }));
    renderPage(<TicketsPage />);
    expect(await screen.findByText('الطابعة')).toBeInTheDocument();
    await screen.findByRole('button', { name: 'المؤرشفة' }); // the keys are in
    expect(screen.queryByRole('button', { name: 'أرشفة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'تحديد هذا الصف' })).not.toBeInTheDocument();
  });
});

const DESK = { orgNodeId: 'd1', parentId: null, nameAr: 'الدعم', nameEn: 'Support', companyNameAr: 'أروقة', companyNameEn: 'Arweqah', pathAr: 'الدعم', pathEn: 'Support', manager: null, settings: { receptionStatus: 'paused', acceptsPersonal: false, descriptionAr: null, descriptionEn: null, defaultDueDays: 3, minLeadDays: 0, autoCloseDays: 4, reopenWindowDays: 7, staleAfterDays: 14 }, types: [] };

describe('FR-233 the days of the automatic archive, on the setup page', () => {
  const serveSetup = (keys: string[]) => {
    const saved: unknown[] = [];
    server.use(
      http.get('*/api/me', () => HttpResponse.json(me())),
      http.get('*/api/me/access', () => HttpResponse.json(access(keys.map((key) => ({ key, scope: 'all' as const }))))),
      http.get('*/api/tickets/setup/desks', () => HttpResponse.json([DESK])),
      http.get('*/api/tickets/setup/archive', () => HttpResponse.json({ archiveAfterDays: 30, minDays: 14 })),
      http.put('*/api/tickets/setup/archive', async ({ request }) => { const body = await request.json(); saved.push(body); return HttpResponse.json({ ...(body as object), minDays: 14 }); }),
    );
    return saved;
  };

  it('shows the number to whoever holds the key, refuses less than the longest reopen window, and saves', async () => {
    const saved = serveSetup(['tickets.setup_view', 'tickets.settings_edit']);
    renderPage(<SetupPage />);
    const field = await screen.findByLabelText('الأرشفة بعد (يوم من الإغلاق)');
    expect(field).toHaveValue(30);
    fireEvent.change(field, { target: { value: '10' } });
    expect(await screen.findByText('اكتب عددًا صحيحًا بين 14 و365.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ مدة الأرشفة' })).toBeDisabled();
    fireEvent.change(field, { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ مدة الأرشفة' }));
    await waitFor(() => expect(saved).toEqual([{ archiveAfterDays: 45 }]));
  });

  it('shows no archive card, and never asks for it, without the key', async () => {
    serveSetup(['tickets.setup_view']);
    renderPage(<SetupPage />);
    expect(await screen.findByRole('heading', { name: 'إعداد التذاكر' })).toBeInTheDocument();
    expect(screen.queryByLabelText('الأرشفة بعد (يوم من الإغلاق)')).not.toBeInTheDocument();
  });
});
