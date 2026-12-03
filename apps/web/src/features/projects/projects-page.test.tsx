import { CorePermission, type ProjectDto, type ProjectOptionsDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { ProjectsPage } from './projects-page';

beforeEach(() => window.localStorage.clear());

const project = (over: Partial<ProjectDto> = {}): ProjectDto => ({
  id: 'p1', name: 'مشروع التمكين', zohoCode: 'Z-1', client: { id: 'c1', name: 'وزارة النقل' }, portfolio: { id: 'f1', nameAr: 'محفظة التمكين', nameEn: 'Empowerment' },
  manager: { userId: 'u1', nameAr: 'سارة أحمد', nameEn: 'Sara Ahmed' }, startDate: '2026-11-24', endDate: '2027-11-23', stage: 1, progress: 0, planned: 0, health: 'on_track', ...over,
});
const options: ProjectOptionsDto = { clients: [{ id: 'c1', name: 'وزارة النقل' }], portfolios: [{ id: 'f1', nameAr: 'محفظة التمكين', nameEn: 'Empowerment' }], managers: [{ userId: 'u1', nameAr: 'سارة أحمد', nameEn: 'Sara Ahmed' }] };

function openPage(keys: string[] = [CorePermission.ProjectsView], row: ProjectDto = project()) {
  window.localStorage.setItem('view:projects', 'table');
  const sent: { method: string; url: string }[] = [];
  const person = me(keys.map((key) => ({ key, scope: 'all' as const })));
  server.use(
    http.get('*/api/me', () => HttpResponse.json(person)),
    http.get('*/api/projects/options', () => HttpResponse.json(options)),
    http.get('*/api/projects/people', () => HttpResponse.json([])),
    http.get('*/api/projects', ({ request }) => { sent.push({ method: 'GET', url: request.url }); return HttpResponse.json([row]); }),
    http.delete('*/api/projects/:id', ({ request }) => { sent.push({ method: 'DELETE', url: request.url }); return new HttpResponse(null, { status: 204 }); }),
  );
  renderPage(<ProjectsPage />);
  return { sent };
}

describe('The projects page (FR-264)', () => {
  it('lists the project with its client, portfolio, manager, stage and status', async () => {
    openPage();
    const row = (await screen.findByText('مشروع التمكين')).closest('tr') as HTMLElement;
    expect(within(row).getByText('وزارة النقل')).toBeInTheDocument();
    expect(within(row).getByText('محفظة التمكين')).toBeInTheDocument();
    expect(within(row).getByText('سارة أحمد')).toBeInTheDocument();
    expect(within(row).getByText('في المسار')).toBeInTheDocument();
  });

  it('shows an at-risk project with the warning tone in its details window, as the list does', async () => {
    openPage([CorePermission.ProjectsView], project({ health: 'at_risk' }));
    fireEvent.click(await screen.findByText('مشروع التمكين'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('في خطر').className).toMatch(/yellow/);
  });

  it('sends the search to the API', async () => {
    const { sent } = openPage();
    await screen.findByText('مشروع التمكين');
    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث في المشاريع' }), { target: { value: 'نقل' } });
    await waitFor(() => expect(sent.some((s) => s.method === 'GET' && s.url.includes('q=%D9%86%D9%82%D9%84'))).toBe(true));
  });

  it('hides add, edit and delete from a person who only views', async () => {
    openPage();
    await screen.findByText('مشروع التمكين');
    expect(screen.queryByRole('button', { name: 'مشروع جديد' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });

  it('deletes a project after the confirmation', async () => {
    const { sent } = openPage([CorePermission.ProjectsView, CorePermission.ProjectsDelete]);
    await screen.findByText('مشروع التمكين');
    const buttons = await screen.findAllByRole('button', { name: 'حذف' });
    fireEvent.click(buttons[buttons.length - 1] as HTMLElement);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'حذف' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/projects/p1'))).toBe(true));
  });

  it('opens the form with only the name required and the save button off until it is filled', async () => {
    openPage([CorePermission.ProjectsView, CorePermission.ProjectsCreate]);
    fireEvent.click(await screen.findByRole('button', { name: 'مشروع جديد' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/اسم المشروع/), { target: { value: 'مشروع جديد تماما' } });
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeEnabled());
  });
});
