import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import { access, me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { AuditPage } from './audit-page';

vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const entry = { id: 'a1', actorId: 'u1', actorName: 'سارة أحمد', action: 'task.created', category: 'tasks', entityType: 'task', entityId: '11111111-2222-3333-4444-555555555555', changes: { priority: 'high' }, entityName: { ar: 'TSK-000007', en: 'TSK-000007' }, details: [{ label: { ar: 'الأولوية', en: 'Priority' }, value: { ar: 'عالية', en: 'High' } }], ip: '10.0.0.7', createdAt: '2026-10-24T08:00:00.000Z' };

describe('Audit log: a click on a row opens its entry, and the actions column says "View"', () => {
  it('opens the entry in full from the row and from its action', async () => {
    server.use(
      http.get('*/api/me', () => HttpResponse.json(me())),
      http.get('*/api/audit-logs', () => HttpResponse.json({ items: [entry], total: 1, page: 1, pageSize: 20 })),
    );
    renderPage(<AuditPage />);
    const row = (await screen.findByText('أنشأ مهمة')).closest('tr') as HTMLElement;
    expect(screen.getByRole('columnheader', { name: 'الإجراءات' })).toBeInTheDocument();
    fireEvent.click(within(row).getByText('سارة أحمد'));
    const dialog = await screen.findByRole('dialog', { name: 'قيد التدقيق' });
    expect(within(dialog).getByText('الأولوية')).toBeInTheDocument(); // the key as a label a person knows, the value in words
    expect(within(dialog).getByText('عالية')).toBeInTheDocument();
    expect(within(dialog).getAllByText('TSK-000007').length).toBeGreaterThan(0); // the record the entry is about
    expect(within(dialog).getByText(/"priority": "high"/)).toBeInTheDocument(); // the technical form stays for support
    expect(within(dialog).getByText('10.0.0.7')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'إغلاق' }));
    fireEvent.click(within(row).getByRole('button', { name: 'عرض' }));
    expect(await screen.findByRole('dialog', { name: 'قيد التدقيق' })).toBeInTheDocument();
  });

  it('shows the action as a sentence and its category, never the technical name (FR-63)', async () => {
    server.use(
      http.get('*/api/me', () => HttpResponse.json(me())),
      http.get('*/api/audit-logs', () => HttpResponse.json({ items: [entry], total: 1, page: 1, pageSize: 20 })),
    );
    renderPage(<AuditPage />);
    const row = (await screen.findByText('أنشأ مهمة')).closest('tr') as HTMLElement;
    expect(within(row).getByText('المهام')).toBeInTheDocument();
    expect(screen.queryByText('task.created')).not.toBeInTheDocument();
  });

  it('has one tab per module over one table: «All» first, and a tab asks the API for that module only (FR-193)', async () => {
    const asked: URLSearchParams[] = [];
    server.use(
      http.get('*/api/me', () => HttpResponse.json(me())),
      http.get('*/api/audit-logs', ({ request }) => { asked.push(new URL(request.url).searchParams); return HttpResponse.json({ items: [entry], total: 1, page: 1, pageSize: 20 }); }),
    );
    renderPage(<AuditPage />);
    const tabs = await screen.findByRole('tablist', { name: 'وحدات النظام' });
    expect(within(tabs).getAllByRole('tab').map((t) => t.textContent)).toEqual(['الكل', 'الدخول والأمان', 'الموظفون', 'الهيكل التنظيمي والشركات', 'الأدوار والصلاحيات', 'التذاكر', 'المهام', 'التعاميم والسياسات', 'إدارة المشاريع', 'إعدادات النظام', 'أخرى']);
    expect(within(tabs).getByRole('tab', { name: 'الكل' })).toHaveAttribute('aria-selected', 'true');
    expect(asked.at(-1)?.has('category')).toBe(false);
    fireEvent.click(within(tabs).getByRole('tab', { name: 'التذاكر' }));
    await vi.waitFor(() => expect(asked.at(-1)?.get('category')).toBe('tickets'));
    expect(within(tabs).getByRole('tab', { name: 'التذاكر' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(within(tabs).getByRole('tab', { name: 'الكل' }));
    await vi.waitFor(() => expect(asked.at(-1)?.has('category')).toBe(false));
  });

  it('no longer offers the category as a filter: the tabs are that choice', async () => {
    server.use(
      http.get('*/api/me', () => HttpResponse.json(me())),
      http.get('*/api/audit-logs', () => HttpResponse.json({ items: [entry], total: 1, page: 1, pageSize: 20 })),
    );
    renderPage(<AuditPage />);
    await screen.findByText('أنشأ مهمة');
    fireEvent.click(screen.getByRole('button', { name: /تصفية|الفلاتر/ }));
    expect(screen.queryByLabelText('الفئة')).not.toBeInTheDocument();
  });

  it('ties every tab to the one results area for a screen reader (the tab\'s aria-controls names the tab panel)', async () => {
    renderPage(<AuditPage />);
    const tabs = await screen.findByRole('tablist', { name: 'وحدات النظام' });
    const selected = within(tabs).getByRole('tab', { name: 'الكل' });
    const panel = await screen.findByRole('tabpanel');
    expect(selected).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveAttribute('aria-labelledby', selected.id);
  });
});

const second = { ...entry, id: 'a2', action: 'role.created', category: 'access', actorName: 'خالد' };
const purge = { ...entry, id: 'a3', action: 'audit.entries_purged', category: 'other', actorName: 'مدير' };
function serve(keys: string[]) {
  const calls = { one: [] as string[], many: [] as unknown[] };
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me())),
    http.get('*/api/me/access', () => HttpResponse.json(access(keys.map((key) => ({ key, scope: 'all' as const }))))),
    http.get('*/api/audit-logs', () => HttpResponse.json({ items: [entry, second, purge], total: 3, page: 1, pageSize: 20 })),
    http.delete('*/api/audit-logs/:id', ({ params }) => { calls.one.push(String(params.id)); return new HttpResponse(null, { status: 204 }); }),
    http.post('*/api/audit-logs/delete', async ({ request }) => { const body = (await request.json()) as { ids: string[] }; calls.many.push(body); return HttpResponse.json({ deleted: body.ids.length, kept: 0 }); }),
  );
  return calls;
}
const KEYS = ['audit.view', 'audit.delete'];

describe('FR-246 deleting audit entries for good', () => {
  it('warns before deleting one entry for good, then deletes it', async () => {
    const calls = serve(KEYS);
    renderPage(<AuditPage />);
    const row = (await screen.findByText('أنشأ مهمة')).closest('tr') as HTMLElement;
    fireEvent.click(await within(row).findByRole('button', { name: 'حذف القيد نهائيًا' }));
    const dialog = await screen.findByRole('dialog', { name: 'حذف هذا القيد نهائيًا؟' });
    expect(within(dialog).getByText(/الحذف نهائي ولا يمكن التراجع عنه/)).toBeInTheDocument();
    expect(calls.one).toEqual([]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'حذف نهائيًا' }));
    await waitFor(() => expect(calls.one).toEqual(['a1']));
  });

  it('deletes the ticked entries only after the person types how many, and gives the protected record no box and no icon', async () => {
    const calls = serve(KEYS);
    renderPage(<AuditPage />);
    const boxes = await screen.findAllByRole('checkbox', { name: 'تحديد هذا الصف' });
    expect(boxes).toHaveLength(2); // the record of a deletion takes none
    const purgeRow = (await screen.findByText('حذف قيودًا من سجل التدقيق نهائيًا')).closest('tr') as HTMLElement;
    expect(within(purgeRow).queryByRole('button', { name: 'حذف القيد نهائيًا' })).not.toBeInTheDocument();
    for (const box of boxes) fireEvent.click(box);
    const bar = await screen.findByRole('region', { name: 'حذف القيود المحددة' });
    expect(within(bar).getByRole('status')).toHaveTextContent('قيدان محددان');
    fireEvent.click(within(bar).getByRole('button', { name: 'حذف المحدد نهائيًا' }));
    const dialog = await screen.findByRole('dialog', { name: 'حذف قيدين نهائيًا؟' });
    const confirm = within(dialog).getByRole('button', { name: 'حذف نهائيًا' });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('اكتب 2 لتأكيد الحذف'), { target: { value: '2' } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(calls.many).toEqual([{ ids: ['a1', 'a2'] }]));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'حذف القيود المحددة' })).not.toBeInTheDocument());
  });

  it('shows no box, no icon and no bar to someone without the key', async () => {
    serve(['audit.view']);
    renderPage(<AuditPage />);
    expect(await screen.findByText('أنشأ مهمة')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'تحديد هذا الصف' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف القيد نهائيًا' })).not.toBeInTheDocument();
  });
});

describe('FR-246 the selection and the failed deletion', () => {
  it('drops the ticks when the search changes, so a hidden entry is never deleted with the visible ones', async () => {
    serve(KEYS);
    renderPage(<AuditPage />);
    const [first] = await screen.findAllByRole('checkbox', { name: 'تحديد هذا الصف' });
    fireEvent.click(first as HTMLElement);
    expect(await screen.findByRole('region', { name: 'حذف القيود المحددة' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'خالد' } });
    await waitFor(() => expect(screen.queryByRole('region', { name: 'حذف القيود المحددة' })).not.toBeInTheDocument());
  });

  it('gives no box to the rows of the previous result while a new search is loading, so a hidden entry cannot be ticked', async () => {
    serve(KEYS);
    server.use(http.get('*/api/audit-logs', async ({ request }) => {
      if (new URL(request.url).searchParams.get('search')) await new Promise((resolve) => setTimeout(resolve, 600));
      return HttpResponse.json({ items: [entry, second, purge], total: 3, page: 1, pageSize: 20 });
    }));
    renderPage(<AuditPage />);
    expect(await screen.findAllByRole('checkbox', { name: 'تحديد هذا الصف' })).not.toHaveLength(0);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'خالد' } });
    await waitFor(() => expect(screen.queryAllByRole('checkbox', { name: 'تحديد هذا الصف' })).toHaveLength(0)); // the old rows are still shown, with no boxes
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
    await waitFor(() => expect(screen.queryAllByRole('checkbox', { name: 'تحديد هذا الصف' })).not.toHaveLength(0)); // the new result brings the boxes back
  });

  it('refuses a tick that would take the selection above what one request deletes (500), and says why', async () => {
    const many = Array.from({ length: 501 }, (_, i) => ({ ...entry, id: `b${i}`, entityId: null }));
    server.use(
      http.get('*/api/me', () => HttpResponse.json(me())),
      http.get('*/api/me/access', () => HttpResponse.json(access(KEYS.map((key) => ({ key, scope: 'all' as const }))))),
      http.get('*/api/audit-logs', () => HttpResponse.json({ items: many, total: 501, page: 1, pageSize: 501 })),
    );
    renderPage(<AuditPage />);
    fireEvent.click(await screen.findByRole('checkbox', { name: 'تحديد صفوف هذه الصفحة' }));
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith('الحد الأقصى للتحديد 500 قيد في المرة الواحدة.'));
    expect(screen.queryByRole('region', { name: 'حذف القيود المحددة' })).not.toBeInTheDocument();
  });

  it('keeps a failed deletion in the dialog, in words, and lets the person try again', async () => {
    serve(KEYS);
    server.use(http.delete('*/api/audit-logs/:id', () => HttpResponse.json({ code: 'AUDIT_ENTRY_PROTECTED', message: 'تعذّر حذف هذا القيد' }, { status: 422 })));
    renderPage(<AuditPage />);
    const row = (await screen.findByText('أنشأ مهمة')).closest('tr') as HTMLElement;
    fireEvent.click(await within(row).findByRole('button', { name: 'حذف القيد نهائيًا' }));
    const dialog = await screen.findByRole('dialog', { name: 'حذف هذا القيد نهائيًا؟' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حذف نهائيًا' }));
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'حذف نهائيًا' })).toBeEnabled();
  });
});
