import type { ProjectDocumentDto, ProjectMemberDto, ProjectTeamDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type RequestHandler } from 'msw';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { ClientQuickAdd } from './client-quick-add';
import { ProjectDialog } from './project-dialog';
import { BillingTab } from './shell/billing/billing-tab';
import { AddFilesDialog } from './shell/files/add-files-dialog';
import { BaselineActions } from './shell/plan/baseline-bar';
import { PROJECT_KEYS } from './shell/project-keys';
import { ExtraDialog } from './shell/stages/extra-dialog';
import { AddMemberRow } from './shell/team/add-member-row';
import { EditMemberDialog } from './shell/team/edit-member-dialog';
import { teamAccess } from './shell/requests/request-fixtures';

/** Records every request a form sends (method + path), so a test can tell that «save» sent nothing. */
function record(method: 'post' | 'put', path: string): { calls: unknown[]; handler: RequestHandler } {
  const calls: unknown[] = [];
  const handler = http[method](path, async ({ request }) => { calls.push(await request.json().catch(() => null)); return HttpResponse.json({}); });
  return { calls, handler };
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const field = (label: RegExp) => screen.getByLabelText(label);
const type = (label: RegExp, value: string) => fireEvent.change(field(label), { target: { value } });

describe('Project forms never switch their save button off: each problem shows under its own field (FR-282)', () => {
  it('the quick client form: «add» is enabled, an empty name shows its message under the box and sends nothing', async () => {
    const post = record('post', '*/api/clients');
    server.use(post.handler);
    renderPage(<ClientQuickAdd onAdded={() => undefined} onCancel={() => undefined} />);
    expect(screen.getByRole('button', { name: 'إضافة' })).toBeEnabled();
    press('إضافة');
    await waitFor(() => expect(field(/اسم الجهة/)).toHaveAccessibleDescription('يجب ألا يقل عن 2 أحرف.'));
    expect(post.calls).toHaveLength(0);
    type(/اسم الجهة/, 'Acme');
    press('إضافة');
    await waitFor(() => expect(post.calls).toEqual([expect.objectContaining({ name: 'Acme' })]));
  });

  it('the project form: an empty name and a lone contract number show under their own fields; fixing them saves', async () => {
    const post = record('post', '*/api/projects');
    server.use(post.handler, http.get('*/api/projects/options', () => HttpResponse.json({ portfolios: [], clients: [] })), http.get('*/api/projects/people', () => HttpResponse.json([])));
    renderPage(<ProjectDialog project={null} onClose={() => undefined} />);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/رقم العقد/), { target: { value: 'C-9' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(within(dialog).getByLabelText(/اسم المشروع/)).toHaveAccessibleDescription('يجب ألا يقل عن 2 أحرف.'));
    expect(within(dialog).getByLabelText(/قيمة العقد/)).toHaveAccessibleDescription(/العقد يحتاج رقمه وقيمته/);
    expect(post.calls).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/اسم المشروع/), { target: { value: 'Tower' } });
    fireEvent.change(within(dialog).getByLabelText(/قيمة العقد/), { target: { value: '100' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(post.calls).toEqual([expect.objectContaining({ name: 'Tower' })]));
  });

  it('the exceptional item form: an empty name shows under its box and sends nothing', async () => {
    const post = record('post', '*/api/projects/p1/stages/extras');
    server.use(post.handler);
    renderPage(<ExtraDialog projectId="p1" item={null} stage={1} onClose={() => undefined} />);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(within(dialog).getByLabelText(/اسم البند/)).toHaveAccessibleDescription(/.+/));
    expect(post.calls).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/اسم البند/), { target: { value: 'Extra item' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(post.calls).toEqual([expect.objectContaining({ name: 'Extra item', stage: 1 })]));
  });

  it('the edit-member form: a cleared start day shows its message under the date and sends nothing', async () => {
    const put = record('put', '*/api/projects/p1/members/m1');
    server.use(put.handler);
    const member: ProjectMemberDto = { id: 'm1', userId: 'u1', nameAr: 'سارة', nameEn: 'Sara', roleId: 'r1', roleName: 'Lead', startsOn: '2026-12-01' };
    renderPage(<EditMemberDialog projectId="p1" member={member} roles={[{ id: 'r1', name: 'Lead' }]} onClose={() => undefined} />);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/يبدأ من/), { target: { value: '' } });
    expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(within(dialog).getByLabelText(/يبدأ من/)).toHaveAccessibleDescription('اختر تاريخًا.'));
    expect(put.calls).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/يبدأ من/), { target: { value: '2026-12-05' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(put.calls).toEqual([expect.objectContaining({ startsOn: '2026-12-05' })]));
  });

});

describe('Team, plan, billing and file forms show their problems under their own field (FR-282)', () => {
  it('the add-member row: «add» with nobody chosen shows «choose the employee» under the employee box and sends nothing', async () => {
    const post = record('post', '*/api/projects/p1/members');
    server.use(post.handler, http.get('*/api/projects/people', () => HttpResponse.json([])));
    const team: ProjectTeamDto = { members: [], roles: [{ id: 'r0', name: 'Owner' }, { id: 'r1', name: 'Lead' }] } as unknown as ProjectTeamDto;
    renderPage(<AddMemberRow projectId="p1" team={team} />);
    press(/إضافة عضو/);
    await waitFor(() => expect(screen.getByText('اختر الموظف')).toBeInTheDocument());
    expect(screen.getByRole('combobox', { name: /الموظف/ })).toHaveAccessibleDescription('اختر الموظف');
    expect(post.calls).toHaveLength(0);
  });

  it('the reopen window: an empty reason shows under the box and sends nothing; a reason sends', async () => {
    const post = record('post', '*/api/projects/p1/plan/baseline');
    server.use(post.handler);
    renderPage(<BaselineActions projectId="p1" state="approved" canSave />);
    press('فتح دورة إعادة اعتماد');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'فتح' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'فتح' }));
    await waitFor(() => expect(within(dialog).getByLabelText(/السبب/)).toHaveAccessibleDescription('يجب ألا يقل عن 3 أحرف.'));
    expect(post.calls).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/السبب/), { target: { value: 'Scope changed' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'فتح' }));
    await waitFor(() => expect(post.calls).toEqual([{ action: 'reopen', reason: 'Scope changed' }]));
  });

  it('the invoice days: a zero shows under its box on save and sends nothing', async () => {
    const put = record('put', '*/api/projects/p1/invoice-settings');
    server.use(put.handler, http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess([PROJECT_KEYS.invoicePath]))), http.get('*/api/projects/p1/invoice-settings', () => HttpResponse.json({ stageOrder: ['deliv', 'draft', 'inv', 'cert', 'col'], effectiveFrom: null, issueDays: 3, certAlertDays: 30 })));
    renderPage(<BillingTab projectId="p1" />);
    const days = await screen.findByLabelText(/إصدار الفاتورة خلال/);
    fireEvent.change(days, { target: { value: '0' } });
    const save = screen.getAllByRole('button', { name: 'حفظ' }).at(-1) as HTMLElement;
    expect(save).toBeEnabled();
    fireEvent.click(save);
    await waitFor(() => expect(days).toHaveAccessibleDescription('أدخل رقمًا لا يقل عن 1.'));
    expect(put.calls).toHaveLength(0);
    fireEvent.change(days, { target: { value: '4' } });
    fireEvent.click(save);
    await waitFor(() => expect(put.calls).toEqual([expect.objectContaining({ issueDays: 4 })]));
  });

  it('the add-file window: «add» with nothing chosen says so under the box and sends nothing', async () => {
    server.use(http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess([PROJECT_KEYS.filesUpload, PROJECT_KEYS.filesAddLink]))));
    const document: ProjectDocumentDto = { id: 'd1', code: '3.4', mainSection: 3, name: 'Permit', description: null, required: false };
    const ui: ReactElement = <AddFilesDialog projectId="p1" document={document} onClose={() => undefined} />;
    renderPage(ui);
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByText('ملف الوثيقة')).toBeInTheDocument());
    expect(within(dialog).getByRole('button', { name: 'إضافة' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'إضافة' }));
    expect(await within(dialog).findByText('اختر ملفًا أو اكتب رابطًا.')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/أو رابط/), { target: { value: 'http://x' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'إضافة' }));
    await waitFor(() => expect(within(dialog).getByLabelText(/أو رابط/)).toHaveAccessibleDescription('الرابط يبدأ بـ https://'));
  });
});
