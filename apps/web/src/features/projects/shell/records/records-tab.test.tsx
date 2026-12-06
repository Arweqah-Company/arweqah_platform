import { CorePermission, projectKeyOf, type RecordDetailDto, type RecordRowDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { teamAccess } from '../requests/request-fixtures';
import { RecordsTab } from './records-tab';

beforeEach(() => window.localStorage.clear());
const key = (action: string) => projectKeyOf('records', action);
const ALL = [key('view'), key('risk_view'), key('dec_view'), key('risk_create'), key('risk_edit'), key('risk_delete'), key('dec_create'), key('share'), key('export')];
const person = { nameAr: 'نورة العتيبي', nameEn: 'Noura Alotaibi' };

const row = (over: Partial<RecordRowDto> = {}): RecordRowDto => ({ id: 'r1', type: 'risk', title: 'تأخر توريد الأجهزة', owner: person, ownerUserId: 'u1', recordedOn: '2026-12-01', status: 'open', severity: 16, sharedWithOwner: false, ...over });
const detail = (over: Partial<RecordDetailDto> = {}): RecordDetailDto => ({ ...row(), data: { probability: 4, impact: 4, category: 'schedule', mitigation: 'طلب بديل' }, ...over });

function show(keys: string[], rows: RecordRowDto[], ...extra: RequestHandler[]): void {
  server.use(
    ...extra,
    http.get('*/api/me', () => HttpResponse.json(me([{ key: CorePermission.ProjectsRecordsView, scope: 'all' as const }]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/members', () => HttpResponse.json({ members: [{ id: 'm1', userId: 'u1', nameAr: person.nameAr, nameEn: person.nameEn, roleId: 'r1', roleName: 'مدير', startsOn: '2026-12-01' }], roles: [] })),
    http.get('*/api/projects/p1/records', () => HttpResponse.json({ rows, types: ['risk', 'dec'] })),
    http.get('*/api/projects/p1/records/r1', () => HttpResponse.json(detail())),
  );
  renderRoute([{ path: '/projects/:id/:tab', element: <RecordsTab projectId="p1" /> }], '/projects/p1/records');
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
    const save = within(dialog).getByRole('button', { name: 'حفظ' });
    expect(save).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/^العنوان/), { target: { value: 'خطر جديد' } });
    await waitFor(() => expect(save).toBeEnabled());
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
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/^ما تم/), { target: { value: 'وصلت الأجهزة' } });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    await waitFor(() => expect(sent).toEqual([{ outcome: 'وصلت الأجهزة' }]));
  });
});
