import { CorePermission, projectKeyOf, type RecordDetailDto, type RecordRowDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { chooseOption } from '../../../../../test/select';
import { teamAccess } from '../requests/request-fixtures';
import { RecordsTab } from './records-tab';

beforeEach(() => window.localStorage.clear());
const key = (action: string) => projectKeyOf('records', action);
const ALL = [key('view'), key('risk_view'), key('dec_view'), key('risk_create'), key('risk_edit'), key('risk_delete'), key('dec_create'), key('share'), key('export')];
const person = { nameAr: 'نورة العتيبي', nameEn: 'Noura Alotaibi' };

const row = (over: Partial<RecordRowDto> = {}): RecordRowDto => ({ id: 'r1', type: 'risk', title: 'تأخر توريد الأجهزة', owner: person, ownerUserId: 'u1', recordedOn: '2026-12-01', status: 'open', severity: 16, sharedWithOwner: false, openActions: 0, ...over });
const detail = (over: Partial<RecordDetailDto> = {}): RecordDetailDto => ({ ...row(), data: { probability: 4, impact: 4, category: 'schedule', mitigation: 'طلب بديل' }, ...over });

function show(keys: string[], rows: RecordRowDto[], ...extra: RequestHandler[]): void {
  showAt('/projects/p1/records', keys, rows, ...extra);
}

function showAt(url: string, keys: string[], rows: RecordRowDto[], ...extra: RequestHandler[]): void {
  server.use(
    ...extra,
    http.get('*/api/me', () => HttpResponse.json(me([{ key: CorePermission.ProjectsRecordsView, scope: 'all' as const }]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/members', () => HttpResponse.json({ members: [{ id: 'm1', userId: 'u1', nameAr: person.nameAr, nameEn: person.nameEn, roleId: 'r1', roleName: 'مدير', startsOn: '2026-12-01' }], roles: [] })),
    http.get('*/api/projects/p1/records', () => HttpResponse.json({ rows, types: ['risk', 'dec'] })),
    http.get('*/api/projects/p1/records/r1', () => HttpResponse.json(detail())),
  );
  renderRoute([{ path: '/projects/:id/:tab', element: <RecordsTab projectId="p1" /> }], url);
}

describe('The records tab (FR-273)', () => {
  it('lists the records with their kind and the risk grade, and shows add to a role that holds a create key', async () => {
    show(ALL, [row()]);
    expect(await screen.findByText('تأخر توريد الأجهزة')).toBeInTheDocument();
    expect(screen.getByText('عالٍ')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إضافة سجل' })).toBeInTheDocument();
  });

  it('hides add, edit and delete from a role that only reads', async () => {
    show([key('view'), key('risk_view')], [row()]);
    await screen.findByText('تأخر توريد الأجهزة');
    expect(screen.queryByRole('button', { name: 'إضافة سجل' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });

  it('shows an empty list with its message', async () => {
    show(ALL, []);
    expect(await screen.findByText('لا توجد سجلات بعد.')).toBeInTheDocument();
  });

  it('FR-277: a link with ?open=<id> lands on that record\'s own window', async () => {
    showAt('/projects/p1/records?open=r1', ALL, [row()]);
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('طلب بديل')).toBeInTheDocument();
  });

  it('a click on the row opens the record with the fields of its kind and the close button of a risk', async () => {
    show(ALL, [row()]);
    fireEvent.click(await screen.findByText('تأخر توريد الأجهزة'));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('طلب بديل')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'إغلاق الخطر' })).toBeInTheDocument();
  });

  it('the add form asks for the title, then sends the risk with its scores', async () => {
    const sent: unknown[] = [];
    show(ALL, [row()], http.post('*/api/projects/p1/records', async ({ request }) => { sent.push(await request.json()); return HttpResponse.json(detail(), { status: 201 }); }));
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة سجل' }));
    const dialog = await screen.findByRole('dialog');
    // Only the kind shows first: no other field and no save button until it is chosen.
    expect(within(dialog).queryByLabelText(/^العنوان/)).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'حفظ' })).toBeNull();
    await chooseOption(within(dialog).getByRole('combobox', { name: /^النوع/ }), 'risk');
    const save = await within(dialog).findByRole('button', { name: 'حفظ' });
    expect(save).toBeEnabled(); // never switched off: pressing it says what is missing
    fireEvent.click(save);
    expect(await within(dialog).findByLabelText(/^العنوان/)).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(sent).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^العنوان/), { target: { value: 'خطر جديد' } });
    fireEvent.click(save);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ type: 'risk', title: 'خطر جديد', probability: 3, impact: 3 });
  });

  it('closing a risk needs what was done about it', async () => {
    const sent: unknown[] = [];
    show(ALL, [row()], http.post('*/api/projects/p1/records/r1/close', async ({ request }) => { sent.push(await request.json()); return HttpResponse.json(detail({ status: 'closed' })); }));
    fireEvent.click(await screen.findByText('تأخر توريد الأجهزة'));
    fireEvent.click(await screen.findByRole('button', { name: 'إغلاق الخطر' }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'إغلاق الخطر' });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(await within(dialog).findByLabelText(/^ما تم/)).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(sent).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^ما تم/), { target: { value: 'وصلت الأجهزة' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(sent).toEqual([{ outcome: 'وصلت الأجهزة' }]));
  });

  it('shows the open actions of the meetings, marks a late one and completes it with the meeting edit key (FR-273)', async () => {
    const calls: string[] = [];
    const meeting = row({ id: 'm1', type: 'meet', title: 'اجتماع المتابعة', status: 'late', severity: null, openActions: 1 });
    const open = { recordId: 'm1', meeting: 'اجتماع المتابعة', index: 0, title: 'إرسال المحضر', owner: person, dueOn: '2026-11-01', late: true };
    show([...ALL, key('meet_view'), key('meet_edit')], [meeting], http.get('*/api/projects/p1/records', () => HttpResponse.json({ rows: [meeting], openActions: [open], types: ['risk', 'meet'] })), http.post('*/api/projects/p1/records/m1/actions/0/complete', () => { calls.push('done'); return HttpResponse.json(detail({ id: 'm1', type: 'meet', status: 'complete' })); }));
    expect(await screen.findByText('إرسال المحضر')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'الإجراءات المفتوحة' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'إكمال' }));
    await waitFor(() => expect(calls).toEqual(['done']));
  });

  it('hides «Complete» from a role without the meeting edit key', async () => {
    const meeting = row({ id: 'm1', type: 'meet', title: 'اجتماع', status: 'open', severity: null, openActions: 1 });
    const open = { recordId: 'm1', meeting: 'اجتماع', index: 0, title: 'إرسال المحضر', owner: null, dueOn: null, late: false };
    show([key('view'), key('meet_view')], [meeting], http.get('*/api/projects/p1/records', () => HttpResponse.json({ rows: [meeting], openActions: [open], types: ['meet'] })));
    await screen.findByText('إرسال المحضر');
    expect(screen.queryByRole('button', { name: 'إكمال' })).not.toBeInTheDocument();
  });

  it('adding a stakeholder row asks for the name and a valid e-mail and sends them (FR-273)', async () => {
    const sent: unknown[] = [];
    show([...ALL, key('stake_create')], [], http.get('*/api/projects/p1/records', () => HttpResponse.json({ rows: [], openActions: [], types: ['risk', 'stake'] })), http.post('*/api/projects/p1/records', async ({ request }) => { sent.push(await request.json()); return HttpResponse.json(detail({ type: 'stake', title: 'سلطان' }), { status: 201 }); }));
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة سجل' }));
    const dialog = await screen.findByRole('dialog');
    await chooseOption(within(dialog).getByLabelText(/^النوع/), 'stake');
    fireEvent.change(within(dialog).getByLabelText(/^العنوان/), { target: { value: 'سلطان' } });
    const save = within(dialog).getByRole('button', { name: 'حفظ' });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(await within(dialog).findByLabelText(/^البريد الإلكتروني/)).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(sent).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^البريد الإلكتروني/), { target: { value: 's@mot.example' } });
    fireEvent.click(save);
    await waitFor(() => expect(sent).toEqual([{ type: 'stake', title: 'سلطان', email: 's@mot.example', phone: null }]));
  });

  it('a meeting action without a title shows under its own box and sends nothing (FR-273)', async () => {
    const sent: unknown[] = [];
    show([...ALL, key('meet_create')], [], http.get('*/api/projects/p1/records', () => HttpResponse.json({ rows: [], openActions: [], types: ['risk', 'meet'] })), http.post('*/api/projects/p1/records', async ({ request }) => { sent.push(await request.json()); return HttpResponse.json(detail({ type: 'meet', title: 'اجتماع' }), { status: 201 }); }));
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة سجل' }));
    const dialog = await screen.findByRole('dialog');
    await chooseOption(within(dialog).getByLabelText(/^النوع/), 'meet');
    fireEvent.change(within(dialog).getByLabelText(/^العنوان/), { target: { value: 'اجتماع' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /إضافة إجراء/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await within(dialog).findByLabelText(/^الإجراء/)).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(sent).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^الإجراء/), { target: { value: 'إرسال المحضر' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(sent).toHaveLength(1));
  });
});
