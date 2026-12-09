import type { ExpenseItemDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw';
import { renderRoute } from '../../../test/render';
import { ExpenseDialog } from './expense-dialog';

const stamp = { id: 's1', level: 1, path: ['مصاريف تشغيلية'] } as ExpenseItemDto;
const group = { id: 'g1', level: 2, path: ['مصاريف تشغيلية', 'ضيافة'] } as ExpenseItemDto;
const open = (node: ExpenseItemDto | null, parent: ExpenseItemDto | null) => {
  const sent: unknown[] = [];
  server.use(http.post('*/api/expense-items', async ({ request }) => { sent.push(await request.json()); return HttpResponse.json({ id: 'x' }, { status: 201 }); }));
  const view = renderRoute([{ path: '/', element: <ExpenseDialog node={node} parent={parent} open onOpenChange={() => undefined} /> }], '/');
  return { sent, view };
};

describe('Expense node form (FR-261)', () => {
  it('a new stamp has the name only: save stays enabled, pressing it empty says the name is required under the field and sends nothing, then it saves', async () => {
    const { sent } = open(null, null);
    await screen.findByRole('dialog', { name: 'إضافة طابع' });
    expect(screen.queryByText('الاسم مطلوب')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('مثال: مصاريف ذات طابع تشغيلي')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(await screen.findByText('الاسم مطلوب')).toBeInTheDocument();
    expect(screen.getByLabelText('الاسم *')).toHaveAccessibleDescription('الاسم مطلوب');
    expect(sent).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('الاسم *'), { target: { value: 'مصاريف إدارية' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(sent).toHaveLength(1));
  });

  it('adding under a stamp is a new group and under a group a new item, with the place shown', async () => {
    const { view } = open(null, stamp);
    expect(await screen.findByRole('dialog', { name: 'إضافة مجموعة' })).toBeInTheDocument();
    expect(screen.getByText('تحت: مصاريف تشغيلية')).toBeInTheDocument();
    view.unmount();
    open(null, group);
    expect(await screen.findByRole('dialog', { name: 'إضافة بند' })).toBeInTheDocument();
    expect(screen.getByText('تحت: مصاريف تشغيلية › ضيافة')).toBeInTheDocument();
  });
});
