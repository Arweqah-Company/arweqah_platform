import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/msw';
import { renderRoute } from '../../../test/render';
import { PortalPage } from './portal-page';

const TOKEN = 'c'.repeat(43);
const ME = { person: { name: 'مندوب العميل', email: 'c@client.example' }, project: { name: 'مشروع التمكين', client: null }, preview: false };
const ID = '22222222-2222-4222-8222-222222222222';
const ROW = { id: ID, seq: 2, type: 'approval', title: 'اعتماد الهوية', dueAt: '2026-12-09T09:00:00.000Z', holder: 'owner', cancelled: false };
const DETAIL = { ...ROW, priority: 'medium', description: 'نرجو الاعتماد', step: 1, files: [], actions: [] };
const SUMMARY = { project: { name: 'مشروع التمكين', client: null, startDate: null, endDate: null }, progress: null, tabs: ['requests'], allowRequests: false, waiting: [], updates: [], upcoming: [] };
const CHANGE = { id: ID, seq: 1, title: 'تمديد المدة', requestedOn: '2026-12-01', valueImpact: 10000, durationImpact: 5, description: '', status: 'sent', deliverables: [], decidedAt: null };
const get = (path: string, body: JsonBodyType) => http.get(`*/api/portal/${TOKEN}/${path}`, () => HttpResponse.json(body));

function show(...handlers: Parameters<typeof server.use>) {
  server.use(get('me', ME), ...handlers);
  renderRoute([{ path: '/portal/:token', element: <PortalPage /> }], `/portal/${TOKEN}`);
}
const posts = (path: string, status = 204) => {
  const bodies: unknown[] = [];
  return { bodies, handler: http.post(`*/api/portal/${TOKEN}/${path}`, async ({ request }) => { bodies.push(await request.json()); return status === 204 ? new HttpResponse(null, { status }) : HttpResponse.json({ code: 'PROJECT_REQUEST_TURN' }, { status }); }) };
};

describe('The owner party portal: actions (FR-272)', () => {
  it('answers a step it holds, and names who the action is recorded under', async () => {
    const step = posts(`requests/${ID}/step`);
    show(get('summary', SUMMARY), get('requests', [ROW]), get(`requests/${ID}`, { ...DETAIL, type: 'info' }), step.handler);
    fireEvent.click(await screen.findByText('اعتماد الهوية'));
    expect(await screen.findByText(/سيُسجَّل إجراؤكم باسم مندوب العميل/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'تم، تابعوا' }));
    await waitFor(() => expect(step.bodies).toHaveLength(1));
  });

  it('asks for changes on an approval only with a reason, and sends it', async () => {
    const reject = posts(`requests/${ID}/reject`);
    show(get('summary', SUMMARY), get('requests', [ROW]), get(`requests/${ID}`, DETAIL), reject.handler);
    fireEvent.click(await screen.findByText('اعتماد الهوية'));
    fireEvent.click(await screen.findByRole('button', { name: 'طلب تعديل' }));
    const dialog = await screen.findByRole('dialog', { name: 'طلب تعديل' });
    const send = within(dialog).getByRole('button', { name: 'إرسال طلب التعديل' });
    expect(send).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/ما التعديل المطلوب/), { target: { value: 'غيّروا الألوان' } });
    expect(send).toBeEnabled();
    fireEvent.click(send);
    await waitFor(() => expect(reject.bodies).toEqual([{ reason: 'غيّروا الألوان' }]));
  });

  it('shows no buttons for a request the team holds, and says so when the step moved meanwhile', async () => {
    show(get('summary', SUMMARY), get('requests', [{ ...ROW, holder: 'team' }]), get(`requests/${ID}`, { ...DETAIL, holder: 'team' }));
    fireEvent.click(await screen.findByText('اعتماد الهوية'));
    expect(await screen.findByText('نرجو الاعتماد')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'اعتماد' })).not.toBeInTheDocument();
  });

  it('reports a step that changed under the person', async () => {
    const step = posts(`requests/${ID}/step`, 422);
    show(get('summary', SUMMARY), get('requests', [ROW]), get(`requests/${ID}`, { ...DETAIL, type: 'info' }), step.handler);
    fireEvent.click(await screen.findByText('اعتماد الهوية'));
    fireEvent.click(await screen.findByRole('button', { name: 'تم، تابعوا' }));
    expect(await screen.findByText(/تغيّرت حالة هذا البند/)).toBeInTheDocument();
  });

  it('starts a request only when the manager allows it', async () => {
    const made = posts('requests', 201);
    show(get('summary', { ...SUMMARY, allowRequests: true }), get('requests', []), made.handler);
    fireEvent.click(await screen.findByRole('button', { name: 'طلب جديد' }));
    const dialog = await screen.findByRole('dialog', { name: 'طلب جديد' });
    fireEvent.change(within(dialog).getByLabelText(/عنوان الطلب/), { target: { value: 'نحتاج محضرًا' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'إرسال' }));
    await waitFor(() => expect(made.bodies).toEqual([{ type: 'info', title: 'نحتاج محضرًا', description: '' }]));
  });

  it('has no new-request button while requests are not allowed', async () => {
    show(get('summary', SUMMARY), get('requests', []));
    expect(await screen.findByRole('heading', { name: 'الطلبات' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'الطلبات' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'طلب جديد' })).not.toBeInTheDocument();
  });

  it('reads the conversation of a request and writes in it and answers a message, recorded under the person', async () => {
    const MSG = { id: '44444444-4444-4444-8444-444444444444', parentId: null, authorNameAr: 'سلطان', authorNameEn: 'Sultan', side: 'team', body: 'أرسلوا الهوية', deleted: false, files: [], createdAt: '2026-12-06T09:00:00.000Z', mine: false };
    const sent: Record<string, FormDataEntryValue | null>[] = [];
    const wrote = { bodies: sent, handler: http.post(`*/api/portal/${TOKEN}/requests/${ID}/messages`, async ({ request }) => { const form = await request.formData(); sent.push({ body: form.get('body'), parentId: form.get('parentId') }); return HttpResponse.json({ id: 'm' }, { status: 201 }); }) };
    show(get('summary', SUMMARY), get('requests', [ROW]), get(`requests/${ID}`, DETAIL), get(`requests/${ID}/messages`, [MSG]), wrote.handler);
    fireEvent.click(await screen.findByText('اعتماد الهوية'));
    expect(await screen.findByText('أرسلوا الهوية')).toBeInTheDocument();
    const send = screen.getByRole('button', { name: 'إرسال' });
    expect(send).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'رد' }));
    fireEvent.change(screen.getByLabelText('اكتبوا رسالة للفريق'), { target: { value: 'تم الإرسال' } });
    fireEvent.click(send);
    await waitFor(() => expect(wrote.bodies).toEqual([{ body: 'تم الإرسال', parentId: MSG.id }]));
  });

  it('marks a message the team recorded for this party, and a history line the team recorded, as recorded on its behalf (FR-267)', async () => {
    const MSG = { id: '55555555-5555-4555-8555-555555555555', parentId: null, authorNameAr: '', authorNameEn: '', side: 'owner', recordedByTeam: true, body: 'قلنا هاتفيًا إننا موافقون', deleted: false, files: [], createdAt: '2026-12-06T09:00:00.000Z', mine: false };
    const detail = { ...DETAIL, actions: [{ id: 'a1', action: 'responded', side: 'owner', step: null, recordedVia: 'phone', at: '2026-12-06T09:00:00.000Z' }] };
    show(get('summary', SUMMARY), get('requests', [ROW]), get(`requests/${ID}`, detail), get(`requests/${ID}/messages`, [MSG]));
    fireEvent.click(await screen.findByText('اعتماد الهوية'));
    expect(await screen.findByText('قلنا هاتفيًا إننا موافقون')).toBeInTheDocument();
    expect(screen.getAllByText('سجّله فريق المشروع نيابةً عنكم', { exact: false }).length).toBeGreaterThanOrEqual(2);
  });

  it('attaches files to a message: they go with the text in one call, and a chosen file can be taken off', async () => {
    const seen: string[][] = [];
    const real = globalThis.fetch;
    // jsdom's File cannot be streamed by the test server, so the call that carries the form is caught here and the others pass through.
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (init?.method !== 'POST' || !String(input).endsWith('/messages')) return real(input, init);
      seen.push((init.body as FormData).getAll('files').map((f) => (f as File).name));
      return new Response(JSON.stringify({ id: 'm' }), { status: 201, headers: { 'content-type': 'application/json' } });
    });
    show(get('summary', SUMMARY), get('requests', [ROW]), get(`requests/${ID}`, DETAIL), get(`requests/${ID}/messages`, []));
    fireEvent.click(await screen.findByText('اعتماد الهوية'));
    const input = await screen.findByLabelText('إرفاق ملفات بالرسالة');
    fireEvent.change(input, { target: { files: [new File(['a'], 'id.png', { type: 'image/png' }), new File(['b'], 'extra.png', { type: 'image/png' })] } });
    fireEvent.click(await screen.findByRole('button', { name: 'إزالة extra.png' }));
    fireEvent.click(screen.getByRole('button', { name: 'إرسال' }));
    await waitFor(() => expect(seen).toEqual([['id.png']]));
    spy.mockRestore();
  });

  it('accepts a change request after a confirmation, and comments only with a reason', async () => {
    const accept = posts(`changes/${ID}/accept`);
    const comment = posts(`changes/${ID}/comment`);
    show(get('summary', { ...SUMMARY, tabs: ['payments'] }), get('payments', { contractValue: 1, currentValue: 1, payments: [], changes: [CHANGE, { ...CHANGE, id: '33333333-3333-4333-8333-333333333333', status: 'approved' }] }), accept.handler, comment.handler);
    expect(await screen.findAllByRole('button', { name: 'قبول' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'تعليق' }));
    const reason = await screen.findByRole('dialog', { name: /تعليق/ });
    expect(within(reason).getByRole('button', { name: 'تعليق' })).toBeDisabled();
    fireEvent.change(within(reason).getByLabelText(/تعليقكم/), { target: { value: 'هل تقللون المدة؟' } });
    fireEvent.click(within(reason).getByRole('button', { name: 'تعليق' }));
    await waitFor(() => expect(comment.bodies).toEqual([{ reason: 'هل تقللون المدة؟' }]));
    fireEvent.click(await screen.findByRole('button', { name: 'قبول' }));
    fireEvent.click(await within(await screen.findByRole('dialog')).findByRole('button', { name: 'قبول' }));
    await waitFor(() => expect(accept.bodies).toHaveLength(1));
  });
});
