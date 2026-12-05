import type { ExpenseItemDto } from '@arweqah-platform/shared';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../../test/render';
import { ExpenseDialog } from './expense-dialog';

const stamp = { id: 's1', level: 1, path: ['مصاريف تشغيلية'] } as ExpenseItemDto;
const group = { id: 'g1', level: 2, path: ['مصاريف تشغيلية', 'ضيافة'] } as ExpenseItemDto;
const open = (node: ExpenseItemDto | null, parent: ExpenseItemDto | null) => renderRoute([{ path: '/', element: <ExpenseDialog node={node} parent={parent} open onOpenChange={() => undefined} /> }], '/');

describe('Expense node form (FR-261)', () => {
  it('a new stamp has the name only, stays quiet at first and says the name is required when it is left empty', async () => {
    open(null, null);
    await screen.findByRole('dialog', { name: 'إضافة طابع' });
    expect(screen.queryByText('الاسم مطلوب')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('مثال: مصاريف ذات طابع تشغيلي')).toBeInTheDocument();
    fireEvent.blur(screen.getByLabelText('الاسم *'));
    expect(await screen.findByText('الاسم مطلوب')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('الاسم *'), { target: { value: 'مصاريف إدارية' } });
    expect(screen.getByRole('button', { name: 'حفظ' })).toBeEnabled();
  });

  it('adding under a stamp is a new group and under a group a new item, with the place shown', async () => {
    const view = open(null, stamp);
    expect(await screen.findByRole('dialog', { name: 'إضافة مجموعة' })).toBeInTheDocument();
    expect(screen.getByText('تحت: مصاريف تشغيلية')).toBeInTheDocument();
    view.unmount();
    open(null, group);
    expect(await screen.findByRole('dialog', { name: 'إضافة بند' })).toBeInTheDocument();
    expect(screen.getByText('تحت: مصاريف تشغيلية › ضيافة')).toBeInTheDocument();
  });
});
