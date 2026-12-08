import { projectKeyOf } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { sampleChange, samplePage, showPaymentsTab } from './payments-fixtures';

beforeEach(() => window.localStorage.clear());
const key = (action: string) => projectKeyOf('payments', action);
const BASE = [key('view'), key('view_contract'), key('view_amounts'), key('chg_view')];
const PREVIEW = {
  recipients: [{ email: 'a@client.example', name: 'Aziz', source: 'client' }, { email: 's@client.example', name: 'Sara', source: 'stakeholder' }],
  subject: 'طلب تغيير {{رقم_الطلب}}', body: 'مرفق {{عنوان_الطلب}}', renderedSubject: 'طلب تغيير ت-002', renderedBody: 'مرفق Second', variables: ['{{رقم_الطلب}}'], pdfName: 'change-request-002.pdf',
};
const sent = (over = {}) => sampleChange({ id: 'c2', seq: 2, title: 'Second', status: 'sent', ...over });

describe('Emailing a change request to the client (FR-271)', () => {
  it('offers «إرسال للعميل» on a sent request for a role with chg_email, not on a draft and not without the key', async () => {
    showPaymentsTab(samplePage([sampleChange(), sent()]), [...BASE, key('chg_email')]);
    await screen.findByText('Second');
    expect(screen.getAllByRole('button', { name: 'إرسال للعميل' })).toHaveLength(1);
  });

  it('hides it from a role without the key', async () => {
    showPaymentsTab(samplePage([sent()]), BASE);
    await screen.findByText('Second');
    expect(screen.queryByRole('button', { name: 'إرسال للعميل' })).not.toBeInTheDocument();
  });

  it('the window opens with the default subject and sends to the people ticked with the PDF', async () => {
    const bodies: unknown[] = [];
    showPaymentsTab(
      samplePage([sent()]),
      [...BASE, key('chg_email')],
      http.get('*/api/projects/p1/changes/c2/email-preview', () => HttpResponse.json(PREVIEW)),
      http.post('*/api/projects/p1/changes/c2/emails', async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json({ id: 'e1', changeId: 'c2', to: [], subject: '', attachPdf: true, status: 'sent', error: null, sentBy: null, sentAt: '2026-12-05T10:00:00Z' }, { status: 201 }); }),
    );
    await screen.findByText('Second');
    fireEvent.click(screen.getByRole('button', { name: 'إرسال للعميل' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByDisplayValue('طلب تغيير {{رقم_الطلب}}')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'معاينة' }));
    expect(within(dialog).getByText('طلب تغيير ت-002')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'إرسال' }));
    await waitFor(() => expect(bodies).toEqual([{ to: ['a@client.example', 's@client.example'], subject: 'طلب تغيير {{رقم_الطلب}}', body: 'مرفق {{عنوان_الطلب}}', attachPdf: true }]));
  });

  it('an empty subject shows under its box on send and sends nothing; fixing it sends', async () => {
    const bodies: unknown[] = [];
    showPaymentsTab(
      samplePage([sent()]),
      [...BASE, key('chg_email')],
      http.get('*/api/projects/p1/changes/c2/email-preview', () => HttpResponse.json(PREVIEW)),
      http.post('*/api/projects/p1/changes/c2/emails', async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json({ id: 'e1', changeId: 'c2', to: [], subject: '', attachPdf: true, status: 'sent', error: null, sentBy: null, sentAt: '2026-12-05T10:00:00Z' }, { status: 201 }); }),
    );
    await screen.findByText('Second');
    fireEvent.click(screen.getByRole('button', { name: 'إرسال للعميل' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(await within(dialog).findByDisplayValue('طلب تغيير {{رقم_الطلب}}'), { target: { value: '' } });
    expect(within(dialog).getByRole('button', { name: 'إرسال' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'إرسال' }));
    await waitFor(() => expect(within(dialog).getByLabelText(/^الموضوع/)).toHaveAccessibleDescription('هذا الحقل مطلوب.'));
    expect(bodies).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^الموضوع/), { target: { value: 'موضوع' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'إرسال' }));
    await waitFor(() => expect(bodies).toEqual([expect.objectContaining({ subject: 'موضوع' })]));
  });

  it('the details show the sent e-mails and a failed one can be sent again', async () => {
    const calls: string[] = [];
    const failed = { id: 'e9', changeId: 'c2', to: ['a@client.example'], subject: 'طلب تغيير ت-002', attachPdf: true, status: 'failed', error: 'a@client.example: mailbox full', sentBy: null, sentAt: '2026-12-05T10:00:00Z' };
    showPaymentsTab(
      samplePage([sent({ email: { status: 'failed', at: failed.sentAt, count: 1 } })]),
      [...BASE, key('chg_email'), key('chg_email_log')],
      http.get('*/api/projects/p1/changes/c2/emails', () => HttpResponse.json([failed])),
      http.post('*/api/projects/p1/changes/c2/emails/e9/retry', () => { calls.push('retry'); return HttpResponse.json({ ...failed, status: 'sent', error: null }, { status: 201 }); }),
    );
    fireEvent.click(await screen.findByText('Second'));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('a@client.example: mailbox full')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'إعادة الإرسال' }));
    await waitFor(() => expect(calls).toEqual(['retry']));
  });
});
