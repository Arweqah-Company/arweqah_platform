import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { samplePage } from './payments/payments-fixtures';
import { ContractFormDialog } from './payments/contract-form-dialog';
import { AttachStepDialog } from './payments/path/attach-step-dialog';
import { ReviseDraftDialog } from './payments/path/revise-draft-dialog';
import { RequestPromptDialog } from './requests/request-prompt-dialog';

function record(method: 'post' | 'put', path: string): { calls: unknown[]; handler: RequestHandler } {
  const calls: unknown[] = [];
  const handler = http[method](path, async ({ request }) => { calls.push(await request.json().catch(() => null)); return HttpResponse.json({}); });
  return { calls, handler };
}

const REQUIRED = 'هذا الحقل مطلوب.';

describe('Project dialogs never switch their save button off: each problem shows under its own field (FR-282)', () => {
  it('the request prompt: an empty reason and a bad time show under their boxes and send nothing', async () => {
    const sent: unknown[] = [];
    renderPage(<RequestPromptDialog title="Reject" minReason={3} reasonLabel="السبب" due="2026-12-10T14:30:00+03:00" confirmLabel="Go" onSend={async (v) => { sent.push(v); }} onClose={() => undefined} />);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^وقت الاستحقاق/), { target: { value: '99:99' } });
    expect(within(dialog).getByRole('button', { name: 'Go' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Go' }));
    await waitFor(() => expect(within(dialog).getByLabelText(/^السبب/)).toHaveAccessibleDescription(REQUIRED));
    expect(within(dialog).getByLabelText(/^وقت الاستحقاق/)).toHaveAccessibleDescription(/.+/);
    expect(sent).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^السبب/), { target: { value: 'سبب' } });
    fireEvent.change(within(dialog).getByLabelText(/^وقت الاستحقاق/), { target: { value: '09:00' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Go' }));
    await waitFor(() => expect(sent).toEqual([expect.objectContaining({ reason: 'سبب' })]));
  });

  it('the draft change request: an empty reason shows under the box and sends nothing; a reason sends', async () => {
    const post = record('post', '*/api/projects/p1/payments/y1/draft-revision');
    server.use(post.handler, http.post('*/api/projects/p1/payments/y1/draft-revision', async ({ request }) => { post.calls.push(await request.json()); return HttpResponse.json({}); }));
    renderPage(<ReviseDraftDialog projectId="p1" paymentId="y1" onClose={() => undefined} />);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'إرسال طلب التعديل' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'إرسال طلب التعديل' }));
    await waitFor(() => expect(within(dialog).getByLabelText(/^ما المطلوب تعديله/)).toHaveAccessibleDescription(REQUIRED));
    expect(post.calls).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^ما المطلوب تعديله/), { target: { value: 'تعديل' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'إرسال طلب التعديل' }));
    await waitFor(() => expect(post.calls).toEqual([{ reason: 'تعديل' }]));
  });

  it('the attaching step: «save» with no file says so under the box and sends nothing', async () => {
    const calls: unknown[] = [];
    server.use(http.post('*/api/projects/p1/payments/y1/draft-revision', async ({ request }) => { calls.push(await request.json()); return HttpResponse.json({}); }));
    renderPage(<AttachStepDialog projectId="p1" paymentId="y1" step="draft" name="Draft" onClose={() => undefined} />);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'حفظ وإتمام الخطوة' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ وإتمام الخطوة' }));
    expect(await within(dialog).findByText('أرفق الملف أولًا.')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('the contract window: an empty contract says what is missing under the fields and sends nothing; a number and a value send', async () => {
    const put = record('put', '*/api/projects/p1/contract');
    server.use(put.handler);
    renderPage(<ContractFormDialog projectId="p1" page={samplePage([], { contract: null })} onClose={() => undefined} />);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await within(dialog).findByText('اكتب رقم العقد وقيمته، أو أغلق النافذة.')).toBeInTheDocument();
    expect(put.calls).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/رقم العقد/), { target: { value: 'C-9' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(within(dialog).getByLabelText(/قيمة العقد/)).toHaveAccessibleDescription(/.+/));
    expect(put.calls).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/قيمة العقد/), { target: { value: '100' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(put.calls).toEqual([expect.objectContaining({ contractNo: 'C-9', value: 100 })]));
  });
});
