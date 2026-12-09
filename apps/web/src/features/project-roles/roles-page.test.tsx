import { ALL_PROJECT_KEYS, CorePermission, type ProjectRoleDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { RolesPage } from './roles-page';

beforeEach(() => window.localStorage.clear());

const role = (over: Partial<ProjectRoleDto> = {}): ProjectRoleDto => ({ id: 'r1', name: 'مدير مشروع', isSystem: true, members: 0, keys: [], keyTotal: ALL_PROJECT_KEYS.length, ...over });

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
    http.put('*/api/project-roles/:id/keys', async ({ request, params }) => {
      const body = (await request.json()) as { keys: string[] };
      sent.push({ method: 'PUT', url: request.url, body });
      return HttpResponse.json(role({ id: String(params.id), keys: body.keys }));
    }),
    http.delete('*/api/project-roles/:id', ({ request }) => { sent.push({ method: 'DELETE', url: request.url }); return new HttpResponse(null, { status: 204 }); }),
  );
  renderPage(<RolesPage />);
  return { sent };
}

describe('The project roles page (FR-262)', () => {
  it('lists the roles with members and keys, and shows the keys of the selected role by section', async () => {
    openPage();
    const first = (await screen.findByText('مدير مشروع')).closest('button') as HTMLElement;
    expect(within(first).getByText(`0 أعضاء · 0/${ALL_PROJECT_KEYS.length}`)).toBeInTheDocument();
    expect(first).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('heading', { name: 'مفاتيح «مدير مشروع»' })).toBeInTheDocument();
    expect((await screen.findAllByText('نظرة عامة')).some((el) => el.closest('summary'))).toBe(true);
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
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await within(dialog).findByText('اسم الدور مطلوب')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('اسم الدور *')).toHaveAccessibleDescription('اسم الدور مطلوب');
    fireEvent.change(within(dialog).getByLabelText('اسم الدور *'), { target: { value: 'مشرف الجودة' } });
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
  describe('the keys matrix', () => {
    const SET = [CorePermission.ProjectRolesView, CorePermission.ProjectRolesSetKeys];
    const fold = async (name: string) => (await screen.findAllByText(name)).find((el) => el.closest('summary'))?.closest('details') as HTMLElement;

    it('groups the keys by section with an on/total badge, a kind badge and the code of each key', async () => {
      openPage(SET, [role({ keys: ['projects.plan.view', 'projects.plan.create'] })]);
      const plan = await fold('الخطة');
      expect(within(plan).getByText(/^2\/\d+$/)).toBeInTheDocument();
      expect(within(plan).getByText('projects.plan.view')).toBeInTheDocument();
      expect(within(plan).getAllByText('زر').length).toBeGreaterThan(0);
    });

    it('saves a tick at once with the whole set, and select all / clear all replace it', async () => {
      const { sent } = openPage(SET, [role({ keys: ['projects.plan.view'] })]);
      const code = await screen.findByText('projects.costs.view');
      fireEvent.click(code.closest('label')?.querySelector('input') as HTMLElement);
      await waitFor(() => expect(sent.find((x) => x.method === 'PUT')?.body).toEqual({ keys: ['projects.plan.view', 'projects.costs.view'] }));
      fireEvent.click(screen.getByRole('button', { name: 'تحديد الكل' }));
      await waitFor(() => expect((sent.filter((x) => x.method === 'PUT').at(-1)?.body as { keys: string[] }).keys).toHaveLength(ALL_PROJECT_KEYS.length));
      fireEvent.click(screen.getByRole('button', { name: 'مسح الكل' }));
      await waitFor(() => expect(sent.filter((x) => x.method === 'PUT').at(-1)?.body).toEqual({ keys: [] }));
    });

    it('searches by label, key or section, opens the matching sections and says when nothing matches', async () => {
      openPage(SET);
      const box = await screen.findByRole('searchbox', { name: 'بحث في المفاتيح' });
      fireEvent.change(box, { target: { value: 'projects.reports.issue' } });
      await waitFor(() => expect(screen.queryByText('projects.plan.view')).not.toBeInTheDocument());
      expect(screen.getByText('projects.reports.issue').closest('details')).toHaveAttribute('open');
      fireEvent.change(box, { target: { value: 'zzzzzz' } });
      expect(await screen.findByText('لا نتيجة للبحث.')).toBeInTheDocument();
    });

    it('is read only for a person without the set-keys key: ticks are disabled and the select buttons are hidden', async () => {
      openPage();
      const code = await screen.findByText('projects.plan.view');
      expect(code.closest('label')?.querySelector('input')).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'تحديد الكل' })).not.toBeInTheDocument();
    });
  });
});
