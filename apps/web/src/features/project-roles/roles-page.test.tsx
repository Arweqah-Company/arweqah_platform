import { CorePermission, type ProjectRoleDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { RolesPage } from './roles-page';

beforeEach(() => window.localStorage.clear());

const role = (over: Partial<ProjectRoleDto> = {}): ProjectRoleDto => ({ id: 'r1', name: 'مدير مشروع', isSystem: true, members: 0, keys: [], keyTotal: 0, ...over });

function openPage(keys: string[] = [CorePermission.ProjectRolesView], roles: ProjectRoleDto[] = [role(), role({ id: 'r2', name: 'مشاهد' })]) {
  const sent: { method: string; url: string; body?: unknown }[] = [];
  const person = me(keys.map((key) => ({ key, scope: 'all' as const })));
  server.use(
    http.get('*/api/me', () => HttpResponse.json(person)),
    http.get('*/api/project-roles', () => HttpResponse.json(roles)),
    http.post('*/api/project-roles', async ({ request }) => {
      const body = (await request.json()) as { name: string };
      sent.push({ method: 'POST', url: request.url, body });
      return HttpResponse.json(role({ id: 'r9', name: body.name, isSystem: false }), { status: 201 });
    }),
    http.delete('*/api/project-roles/:id', ({ request }) => { sent.push({ method: 'DELETE', url: request.url }); return new HttpResponse(null, { status: 204 }); }),
  );
  renderPage(<RolesPage />);
  return { sent };
}

describe('The project roles page (FR-262)', () => {
  it('lists the roles with members and keys, and explains in the card that the keys come with the project sections', async () => {
    openPage();
    const first = (await screen.findByText('مدير مشروع')).closest('button') as HTMLElement;
    expect(within(first).getByText('0 أعضاء · 0/0')).toBeInTheDocument();
    expect(first).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('heading', { name: 'مفاتيح «مدير مشروع»' })).toBeInTheDocument();
    expect(screen.getByText('تظهر المفاتيح مع بناء أقسام المشروع')).toBeInTheDocument();
    expect(screen.getByText(/هذه مفاتيح الفريق داخل المشروع/)).toBeInTheDocument();
  });

  it('selects another role on a click and searches by name', async () => {
    openPage();
    fireEvent.click(await screen.findByText('مشاهد'));
    expect(await screen.findByRole('heading', { name: 'مفاتيح «مشاهد»' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث في الأدوار' }), { target: { value: 'مشاهد' } });
    await waitFor(() => expect(screen.queryByText('مدير مشروع')).not.toBeInTheDocument());
  });

  it('shows the add and the row icons only for the person who holds each key', async () => {
    openPage();
    await screen.findByText('مدير مشروع');
    expect(screen.queryByRole('button', { name: /دور جديد/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /تعديل/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument();
  });

  it('adds a role with its name only and selects it after saving', async () => {
    const { sent } = openPage([CorePermission.ProjectRolesView, CorePermission.ProjectRolesCreate]);
    fireEvent.click(await screen.findByRole('button', { name: /دور جديد/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/تُحدَّد المفاتيح بعد الحفظ/)).toBeInTheDocument();
    const field = within(dialog).getByLabelText('اسم الدور *');
    fireEvent.blur(field);
    expect(await within(dialog).findByText('اسم الدور مطلوب')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeDisabled();
    fireEvent.change(field, { target: { value: 'مشرف الجودة' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'POST' && (s.body as { name: string }).name === 'مشرف الجودة')).toBe(true));
  });

  it('asks before deleting and sends the delete when confirmed', async () => {
    const { sent } = openPage([CorePermission.ProjectRolesView, CorePermission.ProjectRolesDelete]);
    fireEvent.click(await screen.findByRole('button', { name: 'حذف مشاهد' }));
    const confirm = await screen.findByRole('dialog');
    fireEvent.click(within(confirm).getByRole('button', { name: 'حذف' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/project-roles/r2'))).toBe(true));
  });
});
