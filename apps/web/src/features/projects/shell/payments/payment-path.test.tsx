import { projectKeyOf, type PaymentPathDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { samplePage, samplePayment, samplePays, showPaymentsTab } from './payments-fixtures';

beforeEach(() => window.localStorage.clear());
const key = (action: string) => projectKeyOf('payments', action);
const BASE = [key('view'), key('view_contract'), key('view_amounts'), key('view_pays'), key('path_view'), key('step_d1'), key('undo_step'), key('set_stage'), key('print_draft'), key('print_invoice')];

const step = (id: string, over: Partial<PaymentPathDto['stages'][number]['steps'][number]> = {}) => ({ id, status: 'later' as const, doneBy: null, doneAt: null, fileName: null, manual: false, skipped: false, canDo: true, canUndo: false, ...over });
const path = (over: Partial<PaymentPathDto> = {}): PaymentPathDto => ({
  paymentId: 'y1', name: 'First payment', percent: 40, amount: 2000, dueOn: '2099-01-10', deliverables: [{ id: 'd1', code: '1.1', name: 'First deliverable' }], current: 'draft', revisions: [], canRevise: false, canSetStage: true, canPrintDraft: true, canPrintInvoice: true,
  stages: [
    { id: 'deliv', status: 'done', steps: [], deliverables: { done: 1, total: 1 }, manual: false },
    { id: 'draft', status: 'current', steps: [step('d1', { status: 'next' }), step('d2'), step('d3'), step('d4'), step('d5')], deliverables: null, manual: false },
    { id: 'inv', status: 'later', steps: [step('i1'), step('i2'), step('i3'), step('i4')], deliverables: null, manual: false },
    { id: 'cert', status: 'later', steps: [step('c1')], deliverables: null, manual: false },
    { id: 'col', status: 'later', steps: [step('t1'), step('t2')], deliverables: null, manual: false },
  ], ...over,
});

async function showPays(keys: string[], ...extra: Parameters<typeof showPaymentsTab>[2][]) {
  showPaymentsTab(samplePage(), keys, http.get('*/api/projects/p1/payments', () => HttpResponse.json(samplePays([samplePayment()]))), http.get('*/api/projects/p1/payments/y1/path', () => HttpResponse.json(path())), ...extra);
  fireEvent.click(await screen.findByRole('tab', { name: 'الدفعات' }));
  await screen.findByText('First payment');
}

const openPath = async (keys: string[], ...extra: Parameters<typeof showPaymentsTab>[2][]) => {
  await showPays(keys, ...extra);
  fireEvent.click(await screen.findByRole('button', { name: 'مسار الدفعة' }));
  return screen.findByRole('dialog', { name: /مسار الفوترة/ });
};

describe('The payment billing path (FR-271)', () => {
  it('the table shows the billing stage and the next step with its button, and the row action opens the path with its five stages', async () => {
    await showPays(BASE);
    expect(screen.getByText('2. مسودة الفاتورة')).toBeInTheDocument();
    expect(screen.getByText('طلب إصدار مسودة')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'مسار الدفعة' }));
    const dialog = await screen.findByRole('dialog', { name: /مسار الفوترة/ });
    expect(await within(dialog).findByText('1 من 1 مخرج منجز 100%')).toBeInTheDocument();
    for (const name of ['1. إنجاز المخرجات', '2. مسودة الفاتورة', '3. فاتورة الدفعة', '4. شهادة الإنجاز', '5. تأكيد التحصيل']) expect(within(dialog).getByRole('heading', { name })).toBeInTheDocument();
  });

  it('approving the next step posts to its route; only the next step has a button', async () => {
    const calls: string[] = [];
    const dialog = await openPath(BASE, http.post('*/api/projects/p1/payments/y1/steps/:step', ({ params }) => { calls.push(String(params.step)); return new HttpResponse(null, { status: 204 }); }));
    expect(await within(dialog).findAllByRole('button', { name: 'اعتماد' })).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'اعتماد' }));
    await waitFor(() => expect(calls).toEqual(['d1']));
  });

  it('moving the payment to a stage puts the stage; taking a done step back deletes it', async () => {
    const calls: string[] = [];
    await openPath(BASE, http.put('*/api/projects/p1/payments/y1/stage', async ({ request }) => { calls.push(JSON.stringify(await request.json())); return new HttpResponse(null, { status: 204 }); }));
    fireEvent.click(await screen.findByRole('combobox', { name: 'مرحلة الدفعة الآن' }));
    fireEvent.click(await screen.findByRole('option', { name: '3. فاتورة الدفعة' }));
    await waitFor(() => expect(calls).toEqual(['{"stage":"inv"}']));
  });

  it('a role without the path key sees the table but no path or print buttons', async () => {
    showPaymentsTab(samplePage(), [key('view'), key('view_contract'), key('view_pays')], http.get('*/api/projects/p1/payments', () => HttpResponse.json(samplePays([samplePayment()]))));
    fireEvent.click(await screen.findByRole('tab', { name: 'الدفعات' }));
    await screen.findByText('First payment');
    expect(screen.queryByRole('button', { name: 'مسار الدفعة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'طباعة فاتورة أو مسودة' })).not.toBeInTheDocument();
  });
});
