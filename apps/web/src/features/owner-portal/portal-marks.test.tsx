import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw';
import { renderRoute } from '../../../test/render';
import { PortalPage } from './portal-page';
import { PortalPreview } from './portal-preview';

const TOKEN = 'd'.repeat(43);
const ID = '55555555-5555-4555-8555-555555555555';
const ROW = { id: ID, seq: 1, type: 'info', title: 'أرسلوا الهوية', dueAt: '2026-12-09T09:00:00.000Z', holder: 'owner', cancelled: false, unread: true };
const SUMMARY = { project: { name: 'مشروع التمكين', client: null, startDate: null, endDate: null }, progress: null, tabs: ['requests'], allowRequests: false, waiting: [], updates: [], upcoming: [] };
const get = (path: string, body: JsonBodyType) => http.get(`*/api/portal/${TOKEN}/${path}`, () => HttpResponse.json(body));

describe('The owner party portal: «new» marks and the preview as a person (FR-272)', () => {
  it('marks a request that is new for the person with a «New» badge, and one that is not without', async () => {
    server.use(get('me', { person: { name: 'منى', email: 'm@x.example' }, project: { name: 'مشروع التمكين', client: null }, preview: false }), get('summary', SUMMARY), get('requests', [ROW, { ...ROW, id: '66666666-6666-4666-8666-666666666666', seq: 2, title: 'مقروء', unread: false }]));
    renderRoute([{ path: '/portal/:token', element: <PortalPage /> }], `/portal/${TOKEN}`);
    expect(await screen.findByText('أرسلوا الهوية')).toBeInTheDocument();
    expect(screen.getAllByText('جديد')).toHaveLength(1);
  });

  it('the team picks a person to look as, and every read of the preview then carries that person', async () => {
    const asked: string[] = [];
    const PERSON = '77777777-7777-4777-8777-777777777777';
    server.use(
      http.get('*/api/projects/p1/owner-preview/people', () => HttpResponse.json([{ id: PERSON, name: 'سلطان' }])),
      http.get('*/api/projects/p1/owner-preview/me', ({ request }) => { asked.push(new URL(request.url).search); return HttpResponse.json({ person: { name: 'سلطان', email: '' }, project: { name: 'مشروع التمكين', client: null }, preview: true }); }),
      http.get('*/api/projects/p1/owner-preview/summary', () => HttpResponse.json(SUMMARY)),
      http.get('*/api/projects/p1/owner-preview/requests', ({ request }) => { asked.push(new URL(request.url).search); return HttpResponse.json([ROW]); }),
    );
    renderRoute([{ path: '/p', element: <PortalPreview projectId="p1" /> }], '/p');
    fireEvent.click(await screen.findByRole('combobox', { name: /عرض البوابة كما يراها/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'سلطان' }));
    await waitFor(() => expect(asked).toContain(`?as=${PERSON}`));
  });
});
