import { CorePermission, type ProjectDto, type ProjectOptionsDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { chooseOption } from '../../../test/select';
import { ProjectsPage } from './projects-page';

beforeEach(() => window.localStorage.clear());

const project = (over: Partial<ProjectDto> = {}): ProjectDto => ({
  id: 'p1', name: 'مشروع التمكين', zohoCode: 'Z-1', client: { id: 'c1', name: 'وزارة النقل' }, portfolio: { id: 'f1', nameAr: 'محفظة التمكين', nameEn: 'Empowerment' },
  manager: { userId: 'u1', nameAr: 'سارة أحمد', nameEn: 'Sara Ahmed' }, startDate: '2026-11-24', endDate: '2027-11-23', stage: 1, planLastLevel: 3, hiddenSections: [], progress: 0, planned: 0, health: 'on_track', contract: null, ...over,
});
const options: ProjectOptionsDto = { clients: [{ id: 'c1', name: 'وزارة النقل' }], portfolios: [{ id: 'f1', nameAr: 'محفظة التمكين', nameEn: 'Empowerment' }], managers: [{ userId: 'u1', nameAr: 'سارة أحمد', nameEn: 'Sara Ahmed' }] };

function openPage(keys: string[] = [CorePermission.ProjectsView], row: ProjectDto = project()) {
  window.localStorage.setItem('view:projects', 'table');
  const sent: { method: string; url: string; body?: unknown }[] = [];
  const person = me(keys.map((key) => ({ key, scope: 'all' as const })));
  server.use(
    http.get('*/api/me', () => HttpResponse.json(person)),
    http.get('*/api/projects/options', () => HttpResponse.json(options)),
    http.get('*/api/projects/people', () => HttpResponse.json([])),
    http.get('*/api/projects', ({ request }) => { sent.push({ method: 'GET', url: request.url }); return HttpResponse.json([row]); }),
    http.post('*/api/projects', async ({ request }) => { const body = await request.json(); sent.push({ method: 'POST', url: request.url, body }); return HttpResponse.json(project(), { status: 201 }); }),
    http.put('*/api/projects/:id', async ({ request }) => { const body = await request.json(); sent.push({ method: 'PUT', url: request.url, body }); return HttpResponse.json(project()); }),
    http.post('*/api/clients', async ({ request }) => { const body = (await request.json()) as { name: string }; sent.push({ method: 'POST', url: request.url, body }); return HttpResponse.json({ id: 'c9', name: body.name, email: null, phone: null, projectsCount: 0, projectNames: [] }, { status: 201 }); }),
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

  it('shows the progress as a bar with its percent and the planned percent under it, and the stage as a badge', async () => {
    openPage([CorePermission.ProjectsView], project({ progress: 40, planned: 55 }));
    const row = (await screen.findByText('مشروع التمكين')).closest('tr') as HTMLElement;
    expect(within(row).getByRole('progressbar', { name: 'الإنجاز / المخطط' })).toHaveAttribute('aria-valuenow', '40');
    expect(within(row).getByText('40%')).toBeInTheDocument();
    expect(within(row).getByText('المخطط 55%')).toBeInTheDocument();
    expect(within(row).getByText('التخطيط').className).toMatch(/petrol/);
  });

  it('FR-265: the view icon (which opens the project page) is shown only with the overview key; without it the row opens the details window', async () => {
    openPage();
    fireEvent.click(await screen.findByText('مشروع التمكين'));
    expect(within(await screen.findByRole('dialog')).getByText('Z-1')).toBeInTheDocument();
  });

  it('FR-265: with the overview key the row has the view icon that opens the project', async () => {
    openPage([CorePermission.ProjectsView, CorePermission.ProjectsOverviewView]);
    await screen.findByText('مشروع التمكين');
    expect(await screen.findByRole('button', { name: 'عرض' })).toBeInTheDocument();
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

  it('FR-267: changing the manager asks whether the previous one leaves the project team, and sends the answer (yes removes, no keeps)', async () => {
    const { sent } = openPage([CorePermission.ProjectsView, CorePermission.ProjectsUpdate]);
    server.use(http.get('*/api/projects/people', () => HttpResponse.json([{ id: 'u2', nameAr: 'خالد الحربي', nameEn: 'Khaled', email: 'k@x', employeeNumber: null }])));
    for (const [button, expected] of [['نعم، أزِله من الفريق', true], ['لا، أبقِه في الفريق', false]] as const) {
      sent.length = 0;
      fireEvent.click(await screen.findByRole('button', { name: 'تعديل' }));
      const form = await screen.findByRole('dialog', { name: 'تعديل المشروع' });
      await chooseOption(within(form).getByRole('combobox', { name: 'مدير المشروع' }), 'u2');
      fireEvent.click(within(form).getByRole('button', { name: 'حفظ' }));
      const ask = await screen.findByRole('dialog', { name: 'تغيير مدير المشروع' });
      expect(ask).toHaveTextContent('سارة أحمد');
      fireEvent.click(within(ask).getByRole('button', { name: button }));
      await waitFor(() => expect(sent.find((s) => s.method === 'PUT')?.body).toMatchObject({ managerUserId: 'u2', removePreviousManager: expected }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
  });

  it('FR-267: saving without changing the manager does not ask', async () => {
    const { sent } = openPage([CorePermission.ProjectsView, CorePermission.ProjectsUpdate]);
    fireEvent.click(await screen.findByRole('button', { name: 'تعديل' }));
    const form = await screen.findByRole('dialog', { name: 'تعديل المشروع' });
    fireEvent.click(within(form).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'PUT')).toBe(true));
    expect(screen.queryByRole('dialog', { name: 'تغيير مدير المشروع' })).toBeNull();
  });

  it('opens the form with only the name required; the save button is never off, pressing it empty marks the name', async () => {
    openPage([CorePermission.ProjectsView, CorePermission.ProjectsCreate]);
    fireEvent.click(await screen.findByRole('button', { name: 'مشروع جديد' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await within(dialog).findByLabelText(/اسم المشروع/)).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(within(dialog).getByLabelText(/اسم المشروع/), { target: { value: 'مشروع جديد تماما' } });
    await waitFor(() => expect(within(dialog).getByLabelText(/اسم المشروع/)).not.toHaveAttribute('aria-invalid', 'true'));
  });
  describe('the contract box of the form', () => {
    const contract = { contractNo: 'MOT-1', signedOn: '2026-11-01', value: 1500000, vatPercent: 15, party: 'وزارة النقل', ourRole: 'solo' as const };
    const openNew = async () => {
      const page = openPage([CorePermission.ProjectsView, CorePermission.ProjectsCreate]);
      fireEvent.click(await screen.findByRole('button', { name: 'مشروع جديد' }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.change(within(dialog).getByLabelText(/اسم المشروع/), { target: { value: 'مشروع بعقد' } });
      return { ...page, dialog };
    };

    it('is optional, asks for the number and the value together, and sends the contract with the project', async () => {
      const { sent, dialog } = await openNew();
      await waitFor(() => expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeEnabled());
      fireEvent.change(within(dialog).getByLabelText('رقم العقد'), { target: { value: 'MOT-1' } });
      expect(await within(dialog).findByText('العقد يحتاج رقمه وقيمته معًا، أو اتركهما فارغين وأضفه لاحقًا.')).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
      expect(sent.some((s) => s.method === 'POST')).toBe(false); // nothing is sent while the contract is half filled
      fireEvent.change(within(dialog).getByLabelText('قيمة العقد قبل الضريبة (ر.س)'), { target: { value: '1500000' } });
      await waitFor(() => expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeEnabled());
      fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
      await waitFor(() => expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/projects'))?.body).toMatchObject({ name: 'مشروع بعقد', contract: { contractNo: 'MOT-1', value: 1500000, vatPercent: 15, ourRole: 'solo' } }));
    });

    it('sends no contract when its boxes are empty', async () => {
      const { sent, dialog } = await openNew();
      fireEvent.click(await within(dialog).findByRole('button', { name: 'حفظ' }));
      await waitFor(() => expect(sent.find((s) => s.method === 'POST' && s.url.endsWith('/api/projects'))?.body).toMatchObject({ contract: null }));
    });

    it('lets the value of an existing contract change only with a reason (FR-275), and sends it', async () => {
      const { sent } = openPage([CorePermission.ProjectsView, CorePermission.ProjectsUpdate], project({ contract }));
      fireEvent.click(await screen.findByRole('button', { name: 'تعديل' }));
      const dialog = await screen.findByRole('dialog');
      const value = within(dialog).getByLabelText('قيمة العقد قبل الضريبة (ر.س)');
      expect(value).toBeEnabled();
      expect(within(dialog).queryByTestId('value-reason')).toBeNull();
      expect(within(dialog).getByLabelText('رقم العقد')).toHaveValue('MOT-1');
      fireEvent.change(value, { target: { value: '999' } });
      expect(await within(dialog).findByTestId('value-reason')).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
      expect(sent.some((s) => s.method === 'PUT')).toBe(false); // a changed value needs its reason first
      expect(await within(dialog).findByText('اختر سبب التغيير أو اكتب ملاحظة التصحيح.')).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('combobox', { name: 'سبب التعديل' }));
      fireEvent.click(await screen.findByRole('option', { name: 'تصحيح خطأ إدخال' }));
      fireEvent.change(await within(dialog).findByLabelText(/ما الخطأ الذي حدث/), { target: { value: 'خطأ في إدخال القيمة' } });
      fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
      await waitFor(() => expect(sent.find((s) => s.method === 'PUT')?.body).toMatchObject({ contract: { value: 999 }, reason: { type: 'correction', note: 'خطأ في إدخال القيمة' } }));
    });
  });

  describe('«+ new client» inside the client drop-down', () => {
    it('opens the small form in the drop-down itself, adds the client and chooses it', async () => {
      const { sent } = openPage([CorePermission.ProjectsView, CorePermission.ProjectsCreate, CorePermission.ClientsCreate]);
      fireEvent.click(await screen.findByRole('button', { name: 'مشروع جديد' }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('combobox', { name: 'العميل' }));
      fireEvent.click(await screen.findByRole('button', { name: '+ عميل جديد' }));
      fireEvent.change(await screen.findByLabelText(/اسم الجهة/), { target: { value: 'هيئة الاتصالات' } });
      fireEvent.click(screen.getByRole('button', { name: 'إضافة' }));
      await waitFor(() => expect(sent.find((s) => s.url.endsWith('/api/clients'))?.body).toMatchObject({ name: 'هيئة الاتصالات' }));
      await waitFor(() => expect(within(dialog).getByRole('combobox', { name: 'العميل' })).toHaveTextContent('هيئة الاتصالات'));
      expect(screen.queryByLabelText(/اسم الجهة/)).not.toBeInTheDocument();
    });

    it('is not offered to a person who cannot create clients', async () => {
      openPage([CorePermission.ProjectsView, CorePermission.ProjectsCreate]);
      fireEvent.click(await screen.findByRole('button', { name: 'مشروع جديد' }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('combobox', { name: 'العميل' }));
      await screen.findByRole('listbox');
      expect(screen.queryByRole('button', { name: '+ عميل جديد' })).not.toBeInTheDocument();
    });
  });
});
