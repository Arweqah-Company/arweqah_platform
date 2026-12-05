import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../../test/render';
import { ClientDialog } from './client-dialog';

const open = () => renderRoute([{ path: '/', element: <ClientDialog client={null} open onOpenChange={() => undefined} /> }], '/');

describe('Client form validation (FR-258)', () => {
  it('stays quiet at first, then explains the name and the e-mail as they are edited or left; the e-mail is optional', async () => {
    open();
    await screen.findByRole('dialog');
    expect(screen.queryByText('اسم العميل مطلوب')).not.toBeInTheDocument();
    fireEvent.blur(screen.getByLabelText('اسم العميل *'));
    expect(await screen.findByText('اسم العميل مطلوب')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('اسم العميل *'), { target: { value: 'أ' } });
    expect(await screen.findByText('يجب ألا يقل عن 2 أحرف.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('اسم العميل *'), { target: { value: 'وزارة الثقافة' } });
    fireEvent.change(screen.getByLabelText('الإيميل'), { target: { value: 'not-an-email' } });
    expect(await screen.findByText('اكتب إيميلًا صحيحًا.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('الإيميل'), { target: { value: '' } });
    expect(screen.queryByText('اكتب إيميلًا صحيحًا.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ' })).toBeEnabled();
  });
});
