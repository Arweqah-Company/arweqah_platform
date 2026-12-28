import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { TypeDialog } from './type-dialog';

describe('Ticket type dialog: several handlers (FR-133)', () => {
  it('offers the people of the unit and saves every one that was ticked', async () => {
    let sent: { handlerUserIds?: string[] } = {};
    server.use(
      http.get('*/api/tickets/setup/desks/d1/assignees', () => HttpResponse.json([{ id: 'u1', name: 'سارة' }, { id: 'u2', name: 'منى' }])),
      http.post('*/api/tickets/setup/desks/d1/types', async ({ request }) => {
        sent = (await request.json()) as typeof sent;
        return HttpResponse.json({ id: 't1' }, { status: 201 });
      }),
    );
    renderPage(<TypeDialog deskId="d1" type={null} onClose={() => undefined} />);
    const [nameAr, nameEn] = await screen.findAllByRole('textbox');
    fireEvent.change(nameAr as HTMLElement, { target: { value: 'عطل الطابعة' } });
    fireEvent.change(nameEn as HTMLElement, { target: { value: 'Printer fault' } });
    fireEvent.click(screen.getByRole('combobox', { name: 'المسؤولون' }));
    fireEvent.click(await screen.findByRole('option', { name: /سارة/ }));
    fireEvent.click(await screen.findByRole('option', { name: /منى/ }));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(sent.handlerUserIds).toEqual(['u1', 'u2']));
  });
});

describe('Ticket type dialog: custom fields (FR-295)', () => {
  const openDialog = (type: Parameters<typeof TypeDialog>[0]['type']) => {
    server.use(http.get('*/api/tickets/setup/desks/d1/assignees', () => HttpResponse.json([])));
    renderPage(<TypeDialog deskId="d1" type={type} onClose={() => undefined} />);
  };

  it('adds one option at a time for a choice, and keeps it when single and multiple are swapped', async () => {
    openDialog(null);
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة حقل' }));
    for (const name of ['اختيار متعدد', 'اختيار واحد']) {
      fireEvent.click(screen.getByRole('combobox', { name: 'نوع الحقل 1' }));
      fireEvent.click(await screen.findByRole('option', { name: new RegExp(name) }));
      expect(screen.getByRole('combobox', { name: 'نوع الحقل 1' })).toHaveTextContent(name);
      expect(screen.getAllByLabelText(/^الخيار/)).toHaveLength(2); // one option: its Arabic and English boxes
    }
  });

  it('locks the kind of a field that tickets already hold, and says why', async () => {
    const type = { id: 't1', deskId: 'd1', nameAr: 'طلب', nameEn: 'Ask', descriptionAr: null, descriptionEn: null, instructionsAr: null, instructionsEn: null, handlers: [], dueDays: null, isPersonal: false, isActive: true, requesterKinds: ['person' as const], fields: [{ id: 'f1', labelAr: 'الجهاز', labelEn: 'Device', kind: 'text' as const, required: false, options: [], used: true }] };
    openDialog(type);
    expect(await screen.findByRole('combobox', { name: 'نوع الحقل 1' })).toBeDisabled();
    expect(screen.getByText(/فلا يتغير نوعه/)).toBeInTheDocument();
  });
});
