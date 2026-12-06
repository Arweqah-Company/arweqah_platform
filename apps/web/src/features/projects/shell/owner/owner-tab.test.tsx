import { projectKeyOf, type OwnerLinkDto, type OwnerSharesDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { teamAccess } from '../requests/request-fixtures';
import { OwnerTab } from './owner-tab';

const key = (id: string) => projectKeyOf('psettings', id);
const ALL = [key('tab_client'), key('client_link'), key('client_share'), key('client_allow_requests'), key('client_notify')];
const link = (over: Partial<OwnerLinkDto> = {}): OwnerLinkDto => ({ status: 'none', url: null, expiresOn: null, allowRequests: false, notifyEmail: false, accessCount: 0, createdAt: null, ...over });
const SECTIONS = ['requests', 'plan', 'product_log', 'risks', 'targets', 'files', 'payments', 'costs', 'reports', 'chats'] as const;
const shares = (on: string[] = []): OwnerSharesDto => ({ sections: SECTIONS.map((section) => ({ section, available: ['plan', 'files', 'payments', 'costs'].includes(section), shared: on.includes(section) })) });

function show(keys: string[], current: OwnerLinkDto, sharedNow: string[] = [], ...extra: Parameters<typeof server.use>) {
  server.use(
    ...extra,
    http.get('*/api/me', () => HttpResponse.json(me([]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/owner-link', () => HttpResponse.json(current)),
    http.get('*/api/projects/p1/owner-link/shares', () => HttpResponse.json(shares(sharedNow))),
  );
  renderRoute([{ path: '/projects/:id/settings', element: <OwnerTab projectId="p1" /> }], '/projects/p1/settings');
}

describe('The owner party tab: link, behaviour and shared sections (FR-272)', () => {
  it('before the link exists it says so, offers «create» and shows no behaviour card; everything is closed', async () => {
    const calls: string[] = [];
    show(ALL, link(), [], http.post('*/api/projects/p1/owner-link', () => { calls.push('create'); return HttpResponse.json(link({ status: 'active', url: 'http://x/portal/t', expiresOn: '2027-03-01' }), { status: 201 }); }));
    expect(await screen.findByText('لم يُنشأ')).toBeInTheDocument();
    expect(screen.queryByText('سلوك الرابط')).not.toBeInTheDocument();
    expect(await screen.findByText('0 من 10 بند')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء رابط الجهة المالكة' }));
    await waitFor(() => expect(calls).toEqual(['create']));
  });

  it('an active link shows its address, the expiry and the number with access, plus the behaviour card', async () => {
    show(ALL, link({ status: 'active', url: 'http://x/portal/abc', expiresOn: '2027-03-01', accessCount: 2 }));
    expect(await screen.findByDisplayValue('http://x/portal/abc')).toBeInTheDocument();
    expect(screen.getByText(/2027-03-01/)).toBeInTheDocument();
    expect(screen.getByText('سلوك الرابط')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تعطيل الرابط للجميع' })).toBeInTheDocument();
  });

  it('shares sections and saves exactly the chosen ones; a section not built yet only says «coming soon»', async () => {
    const bodies: unknown[] = [];
    show(ALL, link({ status: 'active', url: 'http://x/portal/abc', expiresOn: '2027-03-01' }), [], http.put('*/api/projects/p1/owner-link/shares', async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json(shares(['plan', 'payments'])); }));
    const plan = await screen.findByRole('switch', { name: 'الخطة' });
    fireEvent.click(plan);
    fireEvent.click(screen.getByRole('switch', { name: 'الدفعات' }));
    expect(screen.getAllByText('قريبًا').length).toBeGreaterThanOrEqual(5);
    fireEvent.click(screen.getAllByRole('button', { name: 'حفظ' }).at(-1)!);
    await waitFor(() => expect(bodies).toEqual([{ sections: ['plan', 'payments'] }]));
  });

  it('a role that only sees the tab cannot create, disable or share', async () => {
    show([key('tab_client')], link({ status: 'active', url: 'http://x/portal/abc', expiresOn: '2027-03-01' }));
    await screen.findByDisplayValue('http://x/portal/abc');
    expect(screen.queryByRole('button', { name: 'تعطيل الرابط للجميع' })).not.toBeInTheDocument();
    expect(await screen.findByRole('switch', { name: 'الخطة' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'مشاركة الكل' })).not.toBeInTheDocument();
  });
});
