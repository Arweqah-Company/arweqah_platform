import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw';
import { renderRoute } from '../../../test/render';
import { PortalPage } from './portal-page';

const ME = { person: { name: 'مندوب العميل', email: 'c@client.example' }, project: { name: 'مشروع التمكين', client: 'وزارة النقل' }, preview: false };
const TOKEN = 'a'.repeat(43);

const EMPTY_SUMMARY = { project: { name: 'مشروع التمكين', client: null, startDate: null, endDate: null }, progress: null, tabs: [], allowRequests: false, waiting: [], updates: [], upcoming: [] };

function show(...handlers: Parameters<typeof server.use>) {
  server.use(...handlers, http.get(`*/api/portal/${TOKEN}/summary`, () => HttpResponse.json(EMPTY_SUMMARY)));
  renderRoute([{ path: '/portal/:token', element: <PortalPage /> }], `/portal/${TOKEN}`);
}
const fill = async (password = 'secret-pass') => {
  fireEvent.change(await screen.findByLabelText('الإيميل'), { target: { value: 'c@client.example' } });
  fireEvent.change(screen.getByLabelText('كلمة السر'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'دخول' }));
};

describe('The owner party portal sign-in (FR-272)', () => {
  it('shows only the sign-in, with no project name, until the person is in', async () => {
    show(http.get(`*/api/portal/${TOKEN}/me`, () => HttpResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 })));
    expect(await screen.findByRole('heading', { name: 'تسجيل الدخول إلى متابعة المشروع' })).toBeInTheDocument();
    expect(screen.queryByText('مشروع التمكين')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'دخول' })).toBeDisabled();
  });

  it('signs in and then shows the welcome, the project and the client, and signs out', async () => {
    const bodies: unknown[] = [];
    let out = 0;
    show(
      http.get(`*/api/portal/${TOKEN}/me`, () => HttpResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 })),
      http.post(`*/api/portal/${TOKEN}/login`, async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json(ME); }),
      http.post(`*/api/portal/${TOKEN}/logout`, () => { out += 1; return new HttpResponse(null, { status: 204 }); }),
    );
    await fill();
    expect(await screen.findByText('مرحبًا، مندوب العميل')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'مشروع التمكين' })).toBeInTheDocument();
    expect(screen.getByText('وزارة النقل')).toBeInTheDocument();
    expect(bodies).toEqual([{ email: 'c@client.example', password: 'secret-pass' }]);
    fireEvent.click(screen.getByRole('button', { name: 'خروج' }));
    await waitFor(() => expect(out).toBe(1));
  });

  it('says one thing for a wrong e-mail or password, and another for the lock', async () => {
    let status = 401;
    show(
      http.get(`*/api/portal/${TOKEN}/me`, () => HttpResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 })),
      http.post(`*/api/portal/${TOKEN}/login`, () => HttpResponse.json({ code: 'X' }, { status })),
    );
    await fill();
    expect(await screen.findByText('الإيميل أو كلمة السر غير صحيحة.')).toBeInTheDocument();
    status = 429;
    fireEvent.click(screen.getByRole('button', { name: 'دخول' }));
    expect(await screen.findByText(/تم قفل الدخول مؤقتًا/)).toBeInTheDocument();
  });

  it('a signed-in person is shown straight away (the cookie is still good)', async () => {
    show(http.get(`*/api/portal/${TOKEN}/me`, () => HttpResponse.json(ME)));
    expect(await screen.findByText('مرحبًا، مندوب العميل')).toBeInTheDocument();
    expect(screen.queryByLabelText('كلمة السر')).not.toBeInTheDocument();
  });

  it('a server failure says the link is not available instead of the sign-in', async () => {
    show(http.get(`*/api/portal/${TOKEN}/me`, () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 })));
    expect(await screen.findByText('هذا الرابط غير متاح.')).toBeInTheDocument();
  });
});
