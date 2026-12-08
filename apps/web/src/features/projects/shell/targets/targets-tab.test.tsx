import { CorePermission, projectKeyOf, type TargetDetailDto, type TargetRowDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { teamAccess } from '../requests/request-fixtures';
import { TargetsTab } from './targets-tab';

beforeEach(() => window.localStorage.clear());
const key = (action: string) => projectKeyOf('targets', action);
const ALL = [key('view'), key('create'), key('edit'), key('delete'), key('update_achieved'), key('export')];
const person = { nameAr: 'نورة العتيبي', nameEn: 'Noura Alotaibi' };

const row = (over: Partial<TargetRowDto> = {}): TargetRowDto => ({ id: 't1', name: 'اعتماد 24 مخرجًا', kind: 'main', indicator: 'مخرجات معتمدة', unit: 'مخرج', targetValue: 24, achieved: 2, percent: 8, source: 'works', ownerUserId: 'u1', owner: person, periodFrom: null, periodTo: null, note: '', sharedWithOwner: false, worksCount: 1, ...over });
const detail = (over: Partial<TargetDetailDto> = {}): TargetDetailDto => ({ ...row(), plannedInWorks: 24, measurements: [], works: [{ id: 'w1', name: 'تحكيم الحقائب', kind: '', ownerUserId: 'u1', owner: person, dueOn: '2026-12-01', overdue: true, status: 'in_progress', contribution: 'direct', planned: 24, achieved: 2, notes: '' }], ...over });

function show(keys: string[], rows: TargetRowDto[], ...extra: RequestHandler[]): void {
  server.use(
    ...extra,
    http.get('*/api/me', () => HttpResponse.json(me([{ key: CorePermission.ProjectsTargetsView, scope: 'all' as const }]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/members', () => HttpResponse.json({ members: [{ id: 'm1', userId: 'u1', nameAr: person.nameAr, nameEn: person.nameEn, roleId: 'r1', roleName: 'مدير', startsOn: '2026-12-01' }], roles: [] })),
    http.get('*/api/projects/p1/targets', () => HttpResponse.json({ rows, units: ['مخرج'], indicators: ['مخرجات معتمدة'] })),
    http.get('*/api/projects/p1/targets/t1', () => HttpResponse.json(detail())),
    http.get('*/api/projects/p1/targets/works/w1/updates', () => HttpResponse.json([])),
  );
  renderRoute([{ path: '/projects/:id/:tab', element: <TargetsTab projectId="p1" /> }], '/projects/p1/targets');
}

describe('The targets tab (FR-274)', () => {
  it('lists the targets with what is achieved of what, a bar and the percent, and shows the add button to a role that holds the key', async () => {
    show(ALL, [row()]);
    expect(await screen.findByText('اعتماد 24 مخرجًا')).toBeInTheDocument();
    expect(screen.getByText('8%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إضافة مستهدف' })).toBeInTheDocument();
  });

  it('hides add, edit and delete from a role that only reads', async () => {
    show([key('view')], [row()]);
    await screen.findByText('اعتماد 24 مخرجًا');
    expect(screen.queryByRole('button', { name: 'إضافة مستهدف' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('اعتماد 24 مخرجًا'));
    expect(await screen.findByText('تحكيم الحقائب')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });

  it('shows an empty list with its message', async () => {
    show(ALL, []);
    expect(await screen.findByText('لا مستهدفات بعد.')).toBeInTheDocument();
  });

  it('a click on the row opens the target page with its works, and a late work is marked', async () => {
    show(ALL, [row()]);
    fireEvent.click(await screen.findByText('اعتماد 24 مخرجًا'));
    const works = await screen.findByRole('table', { name: 'أعمال المستهدف' });
    expect(within(works).getByText('تحكيم الحقائب')).toBeInTheDocument();
    expect(within(works).getByText(/متأخر/)).toBeInTheDocument();
  });

  it('the add form asks for the name, indicator, unit and a value above zero before it saves, then sends them', async () => {
    const sent: unknown[] = [];
    show(ALL, [row()], http.post('*/api/projects/p1/targets', async ({ request }) => { sent.push(await request.json()); return HttpResponse.json(detail({ id: 't1' }), { status: 201 }); }));
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة مستهدف' }));
    const dialog = await screen.findByRole('dialog');
    const save = within(dialog).getByRole('button', { name: 'حفظ' });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(await within(dialog).findByLabelText(/^المستهدف \*/)).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(within(dialog).getByLabelText(/^المؤشر/)).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(within(dialog).getByLabelText(/^الوحدة/)).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(within(dialog).getByLabelText(/^القيمة المستهدفة/)).toHaveAccessibleDescription('القيمة المستهدفة رقم صحيح أكبر من صفر');
    expect(sent).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^المستهدف \*/), { target: { value: 'تنفيذ الورش' } });
    fireEvent.change(within(dialog).getByLabelText(/^المؤشر/), { target: { value: 'ورش' } });
    fireEvent.change(within(dialog).getByLabelText(/^الوحدة/), { target: { value: 'ورشة' } });
    fireEvent.change(within(dialog).getByLabelText(/^القيمة المستهدفة/), { target: { value: '0' } });
    fireEvent.change(within(dialog).getByLabelText(/^القيمة المستهدفة/), { target: { value: '12' } });
    fireEvent.click(save);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ name: 'تنفيذ الورش', indicator: 'ورش', unit: 'ورشة', targetValue: 12, source: 'works', kind: 'support' });
  });

  it('the quantity window refuses the same value and sends the new one', async () => {
    const sent: unknown[] = [];
    show(ALL, [row()], http.post('*/api/projects/p1/targets/works/w1/quantity', async ({ request }) => { sent.push(await request.json()); return new HttpResponse(null, { status: 204 }); }));
    fireEvent.click(await screen.findByText('اعتماد 24 مخرجًا'));
    fireEvent.click(await screen.findByText('تحكيم الحقائب'));
    fireEvent.click(await screen.findByRole('button', { name: 'تحديث الكمية' }));
    const dialog = (await screen.findAllByRole('dialog')).at(-1)!;
    const input = within(dialog).getByLabelText(/^المحقق الجديد/);
    fireEvent.change(input, { target: { value: '2' } });
    expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await within(dialog).findByText('المحقق لم يتغير')).toBeInTheDocument();
    expect(input).toHaveAccessibleDescription('المحقق لم يتغير');
    expect(sent).toHaveLength(0);
    fireEvent.change(input, { target: { value: '5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(sent).toEqual([{ achieved: 5, note: '' }]));
  });

  it('a manually measured target shows its measurements card with the latest one marked', async () => {
    show(ALL, [row({ source: 'manual' })], http.get('*/api/projects/p1/targets/t1', () => HttpResponse.json(detail({ source: 'manual', works: [], measurements: [{ id: 'm1', measuredOn: '2026-11-25', value: 81, note: 'استبيان', recordedBy: person, latest: true }] }))));
    fireEvent.click(await screen.findByText('اعتماد 24 مخرجًا'));
    expect(await screen.findByText('الأحدث')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تسجيل قياس' })).toBeInTheDocument();
  });

  it('the add-work window shows what is missing under its own field when saved empty, and sends nothing until it is fixed', async () => {
    const sent: unknown[] = [];
    show(ALL, [row()], http.post('*/api/projects/p1/targets/t1/works', async ({ request }) => { sent.push(await request.json()); return new HttpResponse(null, { status: 204 }); }));
    fireEvent.click(await screen.findByText('اعتماد 24 مخرجًا'));
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة عمل' }));
    const dialog = (await screen.findAllByRole('dialog')).at(-1)!;
    const save = within(dialog).getByRole('button', { name: 'حفظ' });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(await within(dialog).findByLabelText(/^العمل/)).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(within(dialog).getByLabelText(/^المسؤول/)).toHaveAccessibleDescription('اختر المسؤول');
    expect(within(dialog).getByLabelText(/^الكمية المخططة/)).toHaveAccessibleDescription('اكتب الكمية المخططة رقما صحيحا أكبر من صفر');
    expect(sent).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^العمل/), { target: { value: 'عمل جديد' } });
    expect(within(dialog).getByLabelText(/^العمل/)).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('the measurement window asks for the date and the value under their fields, and sends nothing while they are missing', async () => {
    const sent: unknown[] = [];
    show(ALL, [row({ source: 'manual' })], http.get('*/api/projects/p1/targets/t1', () => HttpResponse.json(detail({ source: 'manual', works: [], measurements: [] }))), http.post('*/api/projects/p1/targets/t1/measurements', async ({ request }) => { sent.push(await request.json()); return new HttpResponse(null, { status: 204 }); }));
    fireEvent.click(await screen.findByText('اعتماد 24 مخرجًا'));
    fireEvent.click(await screen.findByRole('button', { name: 'تسجيل قياس' }));
    const dialog = (await screen.findAllByRole('dialog')).at(-1)!;
    const save = within(dialog).getByRole('button', { name: 'حفظ' });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(await within(dialog).findByLabelText(/^القيمة/)).toHaveAccessibleDescription('اكتب عددًا صحيحًا.');
    expect(within(dialog).getByLabelText(/^تاريخ القياس/)).toHaveAccessibleDescription('اختر تاريخًا.');
    expect(sent).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^القيمة/), { target: { value: '7' } });
    expect(within(dialog).getByLabelText(/^القيمة/)).not.toHaveAttribute('aria-invalid', 'true');
  });
});
