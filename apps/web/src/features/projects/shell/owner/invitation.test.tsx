import { projectKeyOf, type OwnerInvitationPreviewDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { teamAccess } from '../requests/request-fixtures';
import { OwnerPreviewPage } from './owner-preview-page';
import { OwnerTab } from './owner-tab';

const key = (id: string) => projectKeyOf('psettings', id);
const ACTIVE = { status: 'active', url: 'http://x/portal/abc', expiresOn: '2027-03-01', allowRequests: false, notifyEmail: false, accessCount: 1, createdAt: '2026-12-01T08:00:00.000Z' };
const PREVIEW: OwnerInvitationPreviewDto = { recipients: [{ id: 'a1', name: 'منى القحطاني', email: 'm@client.example', hasAccess: false }, { id: 'a2', name: 'سلطان', email: 's@client.example', hasAccess: true }], subject: 'دعوة لمتابعة مشروع س', body: 'أ/ {{الاسم}} {{الرابط}} {{كلمة_السر}}', variables: ['{{الاسم}}', '{{الرابط}}', '{{كلمة_السر}}'], renderedSubject: 'دعوة لمتابعة مشروع س', renderedBody: 'أ/ منى http://… ••••' };
const SENT = { id: 'i1', subject: 'دعوة', body: 'x', separatePassword: true, status: 'partial', recipients: [{ name: 'منى القحطاني', email: 'm@client.example', sent: true }, { name: 'سلطان', email: 's@client.example', sent: false }], sentByNameAr: 'مدير', sentByNameEn: 'Manager', sentAt: '2026-12-06T09:00:00.000Z' };

function show(keys: string[], ...extra: Parameters<typeof server.use>) {
  server.use(
    ...extra,
    http.get('*/api/me', () => HttpResponse.json(me([]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/owner-link', () => HttpResponse.json(ACTIVE)),
    http.get('*/api/projects/p1/owner-link/shares', () => HttpResponse.json({ sections: [] })),
    http.get('*/api/projects/p1/owner-link/invitations', () => HttpResponse.json([SENT])),
    http.get('*/api/projects/p1/owner-link/invitations/preview', () => HttpResponse.json(PREVIEW)),
  );
  renderRoute([{ path: '/projects/:id/settings', element: <OwnerTab projectId="p1" /> }], '/projects/p1/settings');
}

describe('The invitation e-mail (FR-272)', () => {
  it('shows the invitations already sent, and hides the card from a role without the key', async () => {
    show([key('tab_client'), key('client_email')]);
    expect(await screen.findByText('منى القحطاني, سلطان')).toBeInTheDocument();
    expect(screen.getByText('أُرسلت جزئيًا')).toBeInTheDocument();
    expect(screen.getByText('في رسالة منفصلة')).toBeInTheDocument();
  });

  it('lists the last five invitations, and the button shows all of them and back (the table takes the width of the screen, not a card)', async () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ ...SENT, id: `i${i}`, subject: `دعوة ${i}`, sentAt: `2026-12-0${i + 1}T08:00:00.000Z` }));
    show([key('tab_client'), key('client_email')], http.get('*/api/projects/p1/owner-link/invitations', () => HttpResponse.json(many)));
    await screen.findAllByText('أُرسلت جزئيًا');
    expect(screen.getAllByText('أُرسلت جزئيًا')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'عرض الكل (7)' }));
    expect(screen.getAllByText('أُرسلت جزئيًا')).toHaveLength(7);
    fireEvent.click(screen.getByRole('button', { name: 'عرض الأقل' }));
    expect(screen.getAllByText('أُرسلت جزئيًا')).toHaveLength(5);
  });

  it('a role without the key sees no invitation card', async () => {
    show([key('tab_client')]);
    expect(await screen.findByDisplayValue('http://x/portal/abc')).toBeInTheDocument();
    expect(screen.queryByText('إيميل الدعوة')).not.toBeInTheDocument();
  });

  it('sends to the chosen people with the message and the separate-password choice, and refuses a message with no password variable', async () => {
    const bodies: unknown[] = [];
    show([key('tab_client'), key('client_email')], http.post('*/api/projects/p1/owner-link/invitations', async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json({ ...SENT, status: 'sent' }, { status: 201 }); }));
    fireEvent.click(await screen.findByRole('button', { name: 'إرسال دعوة' }));
    const dialog = await screen.findByRole('dialog');
    const send = await within(dialog).findByRole('button', { name: 'إرسال دعوة' });
    expect(send).toBeEnabled();
    fireEvent.click(send);
    expect(await within(dialog).findByRole('combobox', { name: 'إلى' })).toHaveAccessibleDescription('اختر شخصًا واحدًا على الأقل.');
    expect(bodies).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole('combobox', { name: 'إلى' }));
    fireEvent.click(await screen.findByRole('option', { name: /منى القحطاني/ }));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    fireEvent.change(within(dialog).getByLabelText(/الرسالة/), { target: { value: 'أ/ {{الاسم}} {{الرابط}}' } });
    expect(await within(dialog).findByText(/لا تحوي متغير كلمة السر/)).toBeInTheDocument();
    fireEvent.click(send);
    expect(within(dialog).getByLabelText(/الرسالة/)).toHaveAccessibleDescription(/أضف متغير كلمة السر/);
    expect(bodies).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole('switch', { name: 'إرسال كلمة السر في رسالة منفصلة' }));
    fireEvent.click(send);
    await waitFor(() => expect(bodies).toEqual([{ to: ['a1'], subject: 'دعوة لمتابعة مشروع س', body: 'أ/ {{الاسم}} {{الرابط}}', separatePassword: true }]));
  });
});

describe('The team\'s preview of the portal (FR-272)', () => {
  const door = (path: string, body: object | unknown[]) => http.get(`*/api/projects/p1/owner-preview/${path}`, () => HttpResponse.json(body));
  const preview = (keys: string[]) => {
    server.use(
      http.get('*/api/me', () => HttpResponse.json(me([]))),
      http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
      door('me', { person: { name: '', email: '' }, project: { name: 'مشروع س', client: null }, preview: true }),
      door('summary', { project: { name: 'مشروع س', client: null, startDate: null, endDate: null }, progress: 25, tabs: ['plan'], allowRequests: false, waiting: [], updates: [], upcoming: [] }),
      door('plan', { today: '2026-12-06', rows: [{ id: 'p1', wbs: '1', level: 1, name: 'مرحلة التحليل', leaf: true, start: '2026-12-01', end: '2026-12-20', progress: 50, status: 'in_progress', milestone: false }] }),
    );
    renderRoute([{ path: '/projects/:id/owner-preview', element: <OwnerPreviewPage /> }], '/projects/p1/owner-preview');
  };

  it('draws the portal with the shared sections, and says nothing is saved', async () => {
    preview([key('client_preview')]);
    expect(await screen.findByText(/لا يُحفظ ولا يُرسل شيء/)).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByRole('table')).getByText('مرحلة التحليل')).toBeInTheDocument());
    expect(screen.getAllByText('25%').length).toBeGreaterThan(0);
  });

  it('a role without the preview key is told so and sees no data', async () => {
    preview([key('tab_client')]);
    expect(await screen.findByText(/لا يتيح معاينة ما تراه الجهة المالكة/)).toBeInTheDocument();
    expect(screen.queryByText('مرحلة التحليل')).not.toBeInTheDocument();
  });
});
