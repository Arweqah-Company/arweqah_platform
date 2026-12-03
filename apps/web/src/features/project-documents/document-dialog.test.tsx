import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../../test/render';
import { DocumentDialog } from './document-dialog';

const open = () => renderRoute([{ path: '/', element: <DocumentDialog document={null} open onOpenChange={() => undefined} /> }], '/');

describe('Document type form (FR-259)', () => {
  it('stays quiet at first, explains the name as it is edited or left, and needs a name (section 00 is preselected) before saving', async () => {
    open();
    await screen.findByRole('dialog');
    expect(screen.getByText(/الرمز يتولد تلقائيًا/)).toBeInTheDocument();
    expect(screen.queryByText('هذا الحقل مطلوب.')).not.toBeInTheDocument();
    fireEvent.blur(screen.getByLabelText('القسم الفرعي (اسم الوثيقة) *'));
    expect(await screen.findByText('هذا الحقل مطلوب.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('القسم الفرعي (اسم الوثيقة) *'), { target: { value: 'أ' } });
    expect(await screen.findByText('يجب ألا يقل عن 2 أحرف.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('القسم الفرعي (اسم الوثيقة) *'), { target: { value: 'ميثاق' } });
    expect(screen.getByRole('button', { name: 'حفظ' })).toBeEnabled();
  });
});
