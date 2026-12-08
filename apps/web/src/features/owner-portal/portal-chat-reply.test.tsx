import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw';
import { renderRoute } from '../../../test/render';
import { PortalPage } from './portal-page';

const TOKEN = 'c'.repeat(43);
const ME = { person: { name: 'مندوب العميل', email: 'c@client.example' }, project: { name: 'مشروع التمكين', client: null }, preview: false };
const SUMMARY = { project: { name: 'مشروع التمكين', client: null, startDate: null, endDate: null }, progress: null, tabs: ['chats'], allowRequests: false, waiting: [], updates: [], upcoming: [] };
const THREAD = { kind: 'project' as const, title: null };
const TEAM = { id: 'm1', parentId: null, thread: THREAD, author: 'منى', side: 'team', mine: false, body: 'تحديث للعميل', createdAt: '2026-12-07T08:00:00.000Z' };
const OWNER = { id: 'm2', parentId: 'm1', thread: THREAD, author: 'مندوب العميل', side: 'owner', mine: true, body: 'وصلنا التحديث', createdAt: '2026-12-07T09:00:00.000Z' };
const get = (path: string, body: JsonBodyType) => http.get(`*/api/portal/${TOKEN}/${path}`, () => HttpResponse.json(body));

function show(rows: unknown[]) {
  const sent: unknown[] = [];
  server.use(get('me', ME), get('summary', SUMMARY), get('chats', { rows }), http.post(`*/api/portal/${TOKEN}/chats/m1/reply`, async ({ request }) => { sent.push(await request.json()); return HttpResponse.json({ id: 'm3' }, { status: 201 }); }));
  renderRoute([{ path: '/portal/:token', element: <PortalPage /> }], `/portal/${TOKEN}`);
  return sent;
}

describe('The owner party answers a shared message (FR-277)', () => {
  it('FR-277: a team message has a «رد» button; the text is sent to that message, and an answer of the person is marked «أنتم»', async () => {
    const sent = show([TEAM, OWNER]);
    expect(await screen.findByText('تحديث للعميل')).toBeInTheDocument();
    expect(screen.getByText('أنتم')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'رد' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'رد' }));
    const send = screen.getByRole('button', { name: 'إرسال' });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('ردّكم'), { target: { value: 'تمام، شكرًا' } });
    fireEvent.click(send);
    await waitFor(() => expect(sent).toEqual([{ body: 'تمام، شكرًا' }]));
  });
});
