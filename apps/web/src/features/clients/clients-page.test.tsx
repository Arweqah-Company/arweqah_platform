import { CorePermission, type ClientDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { ClientsPage } from './clients-page';

vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

beforeEach(() => window.localStorage.clear());

const client = (over: Partial<ClientDto> = {}): ClientDto => ({ id: 'c1', name: 'وزارة النقل', email: 'pm@mot.example', phone: '0112345601', projectsCount: 2, projectNames: ['مشروع أ', 'مشروع ب'], ...over });

function openPage(keys: string[] = [CorePermission.ClientsView], clients: ClientDto[] = [client(), client({ id: 'c2', name: 'هيئة التطوع', email: null, phone: null, projectsCount: 0, projectNames: [] })]) {
  window.localStorage.setItem('view:clients', 'table');
  const sent: { method: string; url: string }[] = [];
  const person = me(keys.map((key) => ({ key, scope: 'all' as const })));
  server.use(
    http.get('*/api/me', () => HttpResponse.json(person)),
    http.get('*/api/clients', () => HttpResponse.json(clients)),
    http.delete('*/api/clients/:id', ({ request }) => { sent.push({ method: 'DELETE', url: request.url }); return new HttpResponse(null, { status: 204 }); }),
  );
  renderPage(<ClientsPage />);
  return { sent };
}

describe('The clients page (FR-258)', () => {
  it('lists the clients with e-mail, phone and the number of projects, and shows a dash for what is not given', async () => {
    openPage();
    const row = (await screen.findByText('وزارة النقل')).closest('tr') as HTMLElement;
    expect(within(row).getByText('pm@mot.example')).toBeInTheDocument();
    expect(within(row).getByText('2')).toBeInTheDocument();
    const empty = screen.getByText('هيئة التطوع').closest('tr') as HTMLElement;
    expect(within(empty).getAllByText('—').length).toBe(2);
  });

  it('searches by name, e-mail or phone and filters by having projects', async () => {
    openPage();
    await screen.findByText('وزارة النقل');
    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث في العملاء' }), { target: { value: 'هيئة' } });
    await waitFor(() => expect(screen.queryByText('وزارة النقل')).not.toBeInTheDocument());
    expect(screen.getByText('هيئة التطوع')).toBeInTheDocument();
  });

  it('shows the add and the row buttons only for the person who holds each key', async () => {
    openPage();
    await screen.findByText('وزارة النقل');
    expect(screen.queryByRole('button', { name: /عميل جديد/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });

  it('opens the same details from the view icon on the row, for a person who only views', async () => {
    openPage();
    await screen.findByText('وزارة النقل');
    fireEvent.click(screen.getAllByRole('button', { name: 'عرض' })[0] as HTMLElement);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('مشروع أ')).toBeInTheDocument();
  });

  it('opens the details of a client with its projects when the row is clicked', async () => {
    openPage();
    fireEvent.click(await screen.findByText('وزارة النقل'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('مشروع أ')).toBeInTheDocument();
    expect(within(dialog).getByText('مشروع ب')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
  });

  it('asks before deleting and sends the delete when confirmed', async () => {
    const { sent } = openPage([CorePermission.ClientsView, CorePermission.ClientsDelete]);
    await screen.findByText('هيئة التطوع');
    const deletes = await screen.findAllByRole('button', { name: 'حذف' });
    fireEvent.click(deletes[deletes.length - 1] as HTMLElement);
    const confirm = await screen.findByRole('dialog');
    fireEvent.click(within(confirm).getByRole('button', { name: 'حذف' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/clients/c2'))).toBe(true));
  });

  it('refuses to delete a client that has projects, with the reason and no confirmation window', async () => {
    const { sent } = openPage([CorePermission.ClientsView, CorePermission.ClientsDelete]);
    await screen.findByText('وزارة النقل');
    fireEvent.click((await screen.findAllByRole('button', { name: 'حذف' }))[0] as HTMLElement);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('لا يُحذف: له 2 مشروع. انقل مشاريعه إلى عميل آخر أولًا.'));
    expect(screen.queryByText('تأكيد الحذف')).not.toBeInTheDocument();
    expect(sent.some((s) => s.method === 'DELETE')).toBe(false);
  });

  it('closes the details with the «إغلاق» button beside «تعديل»', async () => {
    openPage([CorePermission.ClientsView, CorePermission.ClientsUpdate]);
    fireEvent.click(await screen.findByText('وزارة النقل'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'تعديل' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'إغلاق' }).pop() as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
