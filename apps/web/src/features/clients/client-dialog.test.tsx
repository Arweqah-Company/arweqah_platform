import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw';
import { renderRoute } from '../../../test/render';
import { ClientDialog } from './client-dialog';

const open = () => {
  const sent: unknown[] = [];
  server.use(http.post('*/api/clients', async ({ request }) => { sent.push(await request.json()); return HttpResponse.json({ id: 'c1' }, { status: 201 }); }));
  renderRoute([{ path: '/', element: <ClientDialog client={null} open onOpenChange={() => undefined} /> }], '/');
  return sent;
};

describe('Client form validation (FR-258)', () => {
  it('keeps save enabled, shows each problem under its own field when it is pressed, sends nothing, then saves once fixed; the e-mail is optional', async () => {
    const sent = open();
    await screen.findByRole('dialog');
    expect(screen.getByRole('button', { name: 'حفظ' })).toBeEnabled();
    expect(screen.queryByText('اسم العميل مطلوب')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('الإيميل'), { target: { value: 'not-an-email' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(await screen.findByText('اسم العميل مطلوب')).toBeInTheDocument();
    expect(screen.getByLabelText('اسم العميل *')).toHaveAccessibleDescription('اسم العميل مطلوب');
    expect(screen.getByLabelText('الإيميل')).toHaveAccessibleDescription('اكتب إيميلًا صحيحًا.');
    await waitFor(() => expect(screen.getByLabelText('اسم العميل *')).toHaveFocus());
    expect(sent).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('اسم العميل *'), { target: { value: 'أ' } });
    expect(await screen.findByText('يجب ألا يقل عن 2 أحرف.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('اسم العميل *'), { target: { value: 'وزارة الثقافة' } });
    fireEvent.change(screen.getByLabelText('الإيميل'), { target: { value: '' } });
    expect(screen.queryByText('اكتب إيميلًا صحيحًا.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(sent).toHaveLength(1));
  });
});
