import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw';
import { renderRoute } from '../../../test/render';
import { DocumentDialog } from './document-dialog';

const open = () => {
  const sent: unknown[] = [];
  server.use(http.post('*/api/project-documents', async ({ request }) => { sent.push(await request.json()); return HttpResponse.json({ id: 'd1', code: '0.9' }, { status: 201 }); }));
  renderRoute([{ path: '/', element: <DocumentDialog document={null} open onOpenChange={() => undefined} /> }], '/');
  return sent;
};

describe('Document type form (FR-259)', () => {
  it('keeps save enabled; pressing it with no name shows the problem under the name field and sends nothing; a short name is explained; a good one saves (section 00 is preselected)', async () => {
    const sent = open();
    await screen.findByRole('dialog');
    expect(screen.getByText(/الرمز يتولد تلقائيًا/)).toBeInTheDocument();
    expect(screen.queryByText('هذا الحقل مطلوب.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(await screen.findByText('هذا الحقل مطلوب.')).toBeInTheDocument();
    expect(screen.getByLabelText('القسم الفرعي (اسم الوثيقة) *')).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(sent).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('القسم الفرعي (اسم الوثيقة) *'), { target: { value: 'أ' } });
    expect(await screen.findByText('يجب ألا يقل عن 2 أحرف.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('القسم الفرعي (اسم الوثيقة) *'), { target: { value: 'ميثاق' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(sent).toHaveLength(1));
  });
});
