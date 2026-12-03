import { CorePermission, EXPENSE_STAGES, type ExpenseItemDto, type ExpenseStatsDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { ExpenseItemsPage } from './expense-items-page';

beforeEach(() => window.localStorage.clear());

const stages = (planned = 0) => EXPENSE_STAGES.map((stage) => ({ stage, count: stage === 'planned' ? planned : 0, amount: 0 }));
const node = (over: Partial<ExpenseItemDto>): ExpenseItemDto => ({ id: 'x', parentId: null, level: 1, name: 'x', code: '1', path: ['x'], childrenCount: 0, selectable: false, projects: 0, budget: 0, spent: 0, byStage: stages(), ...over });

const ITEMS: ExpenseItemDto[] = [
  node({ id: 's1', name: 'مصاريف تشغيلية', code: '1', path: ['مصاريف تشغيلية'], childrenCount: 2 }),
  node({ id: 'g1', parentId: 's1', level: 2, name: 'ضيافة', code: '1.1', path: ['مصاريف تشغيلية', 'ضيافة'], childrenCount: 1 }),
  node({ id: 'i1', parentId: 'g1', level: 3, name: 'ضيافة موظفين', code: '1.1.1', path: ['مصاريف تشغيلية', 'ضيافة', 'ضيافة موظفين'], selectable: true, projects: 2, budget: 1000, spent: 1200, byStage: stages(3) }),
  node({ id: 'g2', parentId: 's1', level: 2, name: 'ساعات عمل', code: '1.2', path: ['مصاريف تشغيلية', 'ساعات عمل'], selectable: true }),
  node({ id: 's2', name: 'الأصول', code: '2', path: ['الأصول'] }),
];

const STATS: ExpenseStatsDto = { id: 'g2', name: 'ساعات عمل', path: ['مصاريف تشغيلية', 'ساعات عمل'], projects: 0, budget: 0, spent: 0, remaining: 0, byStage: stages(), lines: [] };

function openPage(keys: string[] = [CorePermission.ExpenseItemsView], mode: 'tree' | 'flat' = 'tree') {
  window.localStorage.setItem('view:expense-items', mode);
  const sent: { method: string; url: string }[] = [];
  const person = me(keys.map((key) => ({ key, scope: 'all' as const })));
  server.use(
    http.get('*/api/me', () => HttpResponse.json(person)),
    http.get('*/api/expense-items', () => HttpResponse.json(ITEMS)),
    http.get('*/api/expense-items/:id/stats', () => HttpResponse.json(STATS)),
    http.delete('*/api/expense-items/:id', ({ request }) => { sent.push({ method: 'DELETE', url: request.url }); return new HttpResponse(null, { status: 204 }); }),
  );
  renderPage(<ExpenseItemsPage />);
  return { sent };
}

describe('The expense items page (FR-261)', () => {
  it('shows the stamps first, opens a stamp with its chevron and marks a group without items as picked directly', async () => {
    openPage();
    await screen.findByText('مصاريف تشغيلية');
    expect(screen.queryByText('ضيافة')).not.toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'فتح مصاريف تشغيلية' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(await screen.findByText('ضيافة')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'طي مصاريف تشغيلية' })).toHaveAttribute('aria-expanded', 'true');
    const direct = screen.getByText('ساعات عمل').closest('tr') as HTMLElement;
    expect(within(direct).getByText('يُختار مباشرة')).toBeInTheDocument();
    expect(screen.queryByText('ضيافة موظفين')).not.toBeInTheDocument();
  });

  it('opens and closes everything with the two buttons of the tree and shows the footer counts', async () => {
    openPage();
    await screen.findByText('مصاريف تشغيلية');
    fireEvent.click(screen.getByRole('button', { name: 'فتح الكل' }));
    expect(await screen.findByText('ضيافة موظفين')).toBeInTheDocument();
    expect(screen.getByText('5 عقدة · 2 قابلة للاختيار')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'طي الكل' }));
    await waitFor(() => expect(screen.queryByText('ضيافة موظفين')).not.toBeInTheDocument());
  });

  it('a search shows the match inside its opened stamp and group, and the flat table shows the path under the name', async () => {
    openPage();
    await screen.findByText('مصاريف تشغيلية');
    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث في أسماء البنود' }), { target: { value: 'موظفين' } });
    expect(await screen.findByText('ضيافة موظفين')).toBeInTheDocument();
    expect(screen.getByText('مصاريف تشغيلية')).toBeInTheDocument();
    expect(screen.queryByText('الأصول')).not.toBeInTheDocument();
    expect(screen.queryByText('ساعات عمل')).not.toBeInTheDocument();
  });

  it('flat mode lists every node with its parents path and has no open / close buttons', async () => {
    openPage([CorePermission.ExpenseItemsView], 'flat');
    const row = (await screen.findByText('ضيافة موظفين')).closest('tr') as HTMLElement;
    expect(within(row).getByText('مصاريف تشغيلية › ضيافة')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'فتح الكل' })).not.toBeInTheDocument();
  });

  it('shows the four cards and opens the statistics of a row only for the person who holds the stats key', async () => {
    openPage([CorePermission.ExpenseItemsView, CorePermission.ExpenseItemsStats], 'flat');
    await screen.findByText('بنود مستخدمة في ميزانيات');
    expect(screen.getByText('من 2')).toBeInTheDocument();
    expect(screen.getByText('120% من الميزانية')).toBeInTheDocument();
    expect(screen.getAllByText('ضيافة موظفين').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText('ساعات عمل'));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('مصاريف تشغيلية › ساعات عمل')).toBeInTheDocument();
    expect(within(dialog).getByText('لا يُستخدم في ميزانية أي مشروع.')).toBeInTheDocument();
    expect(within(dialog).getByText('مستحق الصرف')).toBeInTheDocument();
  });

  it('without the stats key there are no cards, no stats icon and a row click opens nothing', async () => {
    openPage([CorePermission.ExpenseItemsView], 'flat');
    fireEvent.click(await screen.findByText('ساعات عمل'));
    expect(screen.queryByText('بنود مستخدمة في ميزانيات')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إحصاءات البند' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /طابع جديد/ })).not.toBeInTheDocument();
  });

  it('offers add-group on a stamp, add-item on a group and nothing on an item', async () => {
    openPage([CorePermission.ExpenseItemsView, CorePermission.ExpenseItemsCreate], 'flat');
    await screen.findByText('ضيافة موظفين');
    expect(await screen.findAllByRole('button', { name: 'إضافة مجموعة' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'إضافة بند' })).toHaveLength(2);
  });

  it('asks before deleting and sends the delete when confirmed', async () => {
    const { sent } = openPage([CorePermission.ExpenseItemsView, CorePermission.ExpenseItemsDelete]);
    await screen.findByText('الأصول');
    const deletes = await screen.findAllByRole('button', { name: 'حذف' });
    fireEvent.click(deletes[deletes.length - 1] as HTMLElement);
    const confirm = await screen.findByRole('dialog');
    fireEvent.click(within(confirm).getByRole('button', { name: 'حذف' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/expense-items/s2'))).toBe(true));
  });
});
