import { projectKeyOf } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { filterChanges, signed } from './payments-model';
import { sampleChange, samplePage, samplePayment, samplePays, showPaymentsTab } from './payments-fixtures';

beforeEach(() => window.localStorage.clear());
const key = (action: string) => projectKeyOf('payments', action);
const ALL = [key('view'), key('view_contract'), key('view_amounts'), key('add_contract'), key('edit_contract'), key('chg_view'), key('chg_create'), key('chg_send'), key('chg_approve'), key('chg_reject'), key('chg_delete'), key('view_pays'), key('pays_edit'), key('export')];

describe('The payments and contract tab (FR-271)', () => {
  it('shows the four figures, the contract card and the change request with its number, and the new button for a role that holds the key', async () => {
    showPaymentsTab(samplePage(), ALL);
    expect(await screen.findByText('Extra workshop')).toBeInTheDocument();
    for (const label of ['قيمة العقد (قبل الضريبة)', 'طلبات التغيير المعتمدة', 'القيمة الحالية', 'نهاية العقد']) expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    expect(screen.getByText('C-1')).toBeInTheDocument();
    expect(screen.getByText('ت-001')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /طلب تغيير جديد/ })).toBeInTheDocument();
  });

  it('a project without a contract says so, offers adding it and hides the change requests', async () => {
    showPaymentsTab(samplePage([], { contract: null, currentValue: null, approvedImpact: null }), ALL);
    expect(await screen.findByText('لم يُضف عقد لهذا المشروع بعد.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إضافة العقد' })).toBeInTheDocument();
    expect(screen.queryByText('طلبات التغيير')).not.toBeInTheDocument();
  });

  it('hides the row actions and the new button from a role without their keys', async () => {
    showPaymentsTab(samplePage(), [key('view'), key('view_contract'), key('chg_view')]);
    await screen.findByText('Extra workshop');
    expect(screen.queryByRole('button', { name: /طلب تغيير جديد/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إرسال للاعتماد' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });

  it('sending a draft from its row posts to /send; a sent one offers approve and reject only', async () => {
    const calls: string[] = [];
    showPaymentsTab(samplePage([sampleChange(), sampleChange({ id: 'c2', seq: 2, title: 'Second', status: 'sent' })]), ALL, http.post('*/api/projects/p1/changes/:id/:act', ({ params }) => { calls.push(`${params.id}/${params.act}`); return new HttpResponse(null, { status: 204 }); }));
    await screen.findByText('Extra workshop');
    expect(screen.getAllByRole('button', { name: 'اعتماد' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'إرسال للاعتماد' }));
    await waitFor(() => expect(calls).toEqual(['c1/send']));
  });

  it('the new window needs a title and a date, and saves with the deliverables chosen', async () => {
    const bodies: unknown[] = [];
    showPaymentsTab(samplePage([]), ALL, http.post('*/api/projects/p1/changes', async ({ request }) => { bodies.push(await request.json()); return new HttpResponse(null, { status: 204 }); }));
    fireEvent.click(await screen.findByRole('button', { name: /طلب تغيير جديد/ }));
    const dialog = await screen.findByRole('dialog');
    const save = within(dialog).getByRole('button', { name: 'حفظ' });
    expect(save).toBeEnabled(); // never switched off: pressing it says what is missing
    fireEvent.click(save);
    // each problem is under its own field
    expect(await within(dialog).findByLabelText(/العنوان/)).toHaveAccessibleDescription('اكتب 3 أحرف على الأقل');
    expect(within(dialog).getByLabelText(/التاريخ/)).toHaveAccessibleDescription('اختر التاريخ');
    expect(within(dialog).getByLabelText(/الأثر على القيمة/)).toHaveAccessibleDescription('اكتب رقمًا');
    expect(bodies).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/العنوان/), { target: { value: 'Extra scope' } });
    fireEvent.change(within(dialog).getByLabelText(/التاريخ/), { target: { value: '2026-12-02' } });
    fireEvent.change(within(dialog).getByLabelText(/الأثر على القيمة/), { target: { value: '250' } });
    await waitFor(() => expect(within(dialog).getByLabelText(/العنوان/)).not.toHaveAttribute('aria-invalid', 'true'));
    fireEvent.click(save);
    await waitFor(() => expect(bodies).toEqual([expect.objectContaining({ title: 'Extra scope', requestedOn: '2026-12-02', valueImpact: 250, send: false })]));
  });

  it('a click on the row opens the details', async () => {
    showPaymentsTab(samplePage(), ALL);
    fireEvent.click(await screen.findByText('Extra workshop'));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Small');
  });
});

describe('The payments sub-tab (FR-271)', () => {
  it('lists the payments with amount and status, the forecast, and warns when the amounts do not reach the contract value', async () => {
    showPaymentsTab(samplePage(), ALL, http.get('*/api/projects/p1/payments', () => HttpResponse.json(samplePays([samplePayment(), samplePayment({ id: 'y2', name: 'Late one', percent: 20, amount: 1000, late: true })]))));
    fireEvent.click(await screen.findByRole('tab', { name: 'الدفعات' }));
    expect(await screen.findByText('First payment')).toBeInTheDocument();
    expect(screen.getByText('التحصيل متأخر')).toBeInTheDocument();
    expect(screen.getByText(/ينقص 2,000 ر.س/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'توقع التحصيل بالشهر' })).toBeInTheDocument();
  });

  it('the edit form shows the running sum, needs a name and an amount, and saves the whole list', async () => {
    const bodies: unknown[] = [];
    showPaymentsTab(samplePage(), ALL, http.put('*/api/projects/p1/payments', async ({ request }) => { bodies.push(await request.json()); return new HttpResponse(null, { status: 204 }); }));
    fireEvent.click(await screen.findByRole('tab', { name: 'الدفعات' }));
    fireEvent.click(await screen.findByRole('button', { name: 'تعديل الدفعات' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('النسبة من العقد: 40%')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'دفعة' }));
    const save = within(dialog).getByRole('button', { name: 'حفظ الدفعات' });
    expect(save).toBeEnabled(); // never switched off: pressing it says what is missing
    fireEvent.click(save);
    expect((await within(dialog).findAllByLabelText(/الدفعة \*/))[1]).toHaveAccessibleDescription('اكتب اسم الدفعة.');
    expect(within(dialog).getAllByLabelText(/المبلغ قبل الضريبة/)[1]).toHaveAccessibleDescription(expect.stringContaining('اكتب مبلغًا أكبر من 0'));
    expect(bodies).toHaveLength(0);
    const names = within(dialog).getAllByLabelText(/الدفعة \*/);
    fireEvent.change(names[1]!, { target: { value: 'Second' } });
    fireEvent.change(within(dialog).getAllByLabelText(/المبلغ قبل الضريبة/)[1]!, { target: { value: '3000' } });
    expect(within(dialog).getByText('100% = قيمة العقد')).toBeInTheDocument();
    fireEvent.click(save);
    await waitFor(() => expect(bodies).toEqual([{ payments: [expect.objectContaining({ id: 'y1', amount: 2000 }), expect.objectContaining({ name: 'Second', amount: 3000, dueOn: null })] }]));
  });

  it('hides the edit button from a role without pays_edit', async () => {
    showPaymentsTab(samplePage(), [key('view'), key('view_contract'), key('view_pays')]);
    fireEvent.click(await screen.findByRole('tab', { name: 'الدفعات' }));
    await screen.findByText('First payment');
    expect(screen.queryByRole('button', { name: /الدفعات/ })).not.toBeInTheDocument();
  });
});

describe('The change request helpers', () => {
  it('signs a number and filters by status and text', () => {
    const f = (n: number) => String(n);
    expect([signed(5, f), signed(-5, f), signed(0, f), signed(null, f)]).toEqual(['+5', '−5', '0', '—']);
    const rows = [sampleChange(), sampleChange({ id: 'c2', seq: 2, title: 'Other', status: 'sent' })];
    expect(filterChanges(rows, { status: 'sent' }).map((c) => c.id)).toEqual(['c2']);
    expect(filterChanges(rows, { q: 'workshop' }).map((c) => c.id)).toEqual(['c1']);
  });
});
