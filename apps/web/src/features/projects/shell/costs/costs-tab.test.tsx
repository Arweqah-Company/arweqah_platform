import { projectKeyOf } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { sampleCosts, sampleLine, sampleStat, showCostsTab } from './cost-fixtures';
import { filterLines } from './costs-model';

beforeEach(() => window.localStorage.clear());
const key = (action: string) => projectKeyOf('costs', action);
const ALL = [key('view'), key('view_budget'), key('budget_add'), key('budget_edit'), key('budget_delete'), key('set_status'), key('mark_spent'), key('cancel'), key('export')];

describe('The costs tab (FR-270)', () => {
  it('shows the six figures, the budget line with its stage and the total, and the add button for a role that holds the key', async () => {
    showCostsTab(sampleCosts(), ALL);
    expect(await screen.findByText('Workshop hall')).toBeInTheDocument();
    for (const label of ['قيمة العقد (قبل الضريبة)', 'الميزانية (مجموع المخرجات)', 'المصروف', 'مستحق الصرف', 'المتبقي من الميزانية', 'الهامش المتوقع (قبل الضريبة)']) expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    expect(screen.getByText(/الإجمالي \(1 بند/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /بنود ميزانية/ })).toBeInTheDocument();
  });

  it('hides add, edit and delete from a role without their keys, and the row opens nothing', async () => {
    showCostsTab(sampleCosts(), [key('view'), key('view_budget')]);
    fireEvent.click(await screen.findByText('Workshop hall'));
    expect(screen.queryByRole('button', { name: /بنود ميزانية/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('the stage chips count the lines and narrow the table', async () => {
    showCostsTab(sampleCosts([sampleLine(), sampleLine({ id: 'l2', description: 'Printing run', stage: 'due', expenseItemId: 'e2', itemName: 'Printing' })]), ALL);
    await screen.findByText('Printing run');
    fireEvent.click(within(screen.getByRole('group', { name: 'تصفية بالمرحلة' })).getByRole('button', { name: /مستحق الصرف/ }));
    await waitFor(() => expect(screen.queryByText('Workshop hall')).not.toBeInTheDocument());
    expect(screen.getByText('Printing run')).toBeInTheDocument();
  });

  it('a click on the row opens the line, a spent stage needs the amount spent, and the save sends the stage', async () => {
    const calls: unknown[] = [];
    showCostsTab(sampleCosts(), ALL, http.put('*/api/projects/p1/costs/lines/l1', async ({ request }) => { calls.push(await request.json()); return new HttpResponse(null, { status: 204 }); }));
    fireEvent.click(await screen.findByText('Workshop hall'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('المرحلة'));
    fireEvent.click(await screen.findByRole('option', { name: 'مصروف' }));
    const save = within(dialog).getByRole('button', { name: 'حفظ' });
    expect(save).toBeEnabled(); // never switched off: pressing it says what is missing, under the field
    fireEvent.click(save);
    expect(await within(dialog).findByLabelText(/المبلغ المصروف فعلًا/)).toHaveAccessibleDescription('اكتب المبلغ المصروف بأكبر من صفر.');
    expect(calls).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/المبلغ المصروف فعلًا/), { target: { value: '900' } });
    fireEvent.click(save);
    await waitFor(() => expect(calls).toEqual([expect.objectContaining({ stage: 'spent', spent: 900, planned: 1000, expenseItemId: 'e1' })]));
  });

  it('the spending items tab lists the catalog rows by level and the months tab lists the months', async () => {
    showCostsTab(sampleCosts(), ALL, http.get('*/api/projects/p1/costs/stats', () => HttpResponse.json([sampleStat()])), http.get('*/api/projects/p1/costs/months', () => HttpResponse.json([{ month: '2026-12', planned: 1000, due: 0, spent: 0 }])));
    fireEvent.click(await screen.findByRole('tab', { name: 'بنود الصرف' }));
    expect(await screen.findByText('100.0%')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'حسب الشهر' }));
    expect(await screen.findByText('2026-12')).toBeInTheDocument();
  });

  it('the by-deliverable view lists the deliverables, shows the chosen one in full and marks one that spent more than its budget', async () => {
    showCostsTab(sampleCosts([sampleLine({ stage: 'spent', planned: 100, spent: 150, remaining: -50 }), sampleLine({ id: 'l2', deliverableId: 'd2', deliverableName: 'Second deliverable', deliverableCode: '1.2', description: 'Printing run' })]), ALL);
    await screen.findByText('Workshop hall');
    fireEvent.click(screen.getByRole('button', { name: 'حسب المخرج' }));
    expect(await screen.findByText('تجاوز')).toBeInTheDocument();
    expect(screen.getByText('تجاوز المصروف الميزانية')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Second deliverable/ }));
    expect(await screen.findByText('Printing run')).toBeInTheDocument();
    expect(screen.getByText('توزيع الميزانية حسب المجموعة')).toBeInTheDocument();
  });

  it('filterLines searches the item, the description, the beneficiary and the deliverable, and filters by stage, stamp and group', () => {
    const lines = [sampleLine(), sampleLine({ id: 'l2', stage: 'due', path: ['Admin', 'Office', 'Printing'], beneficiary: 'Press', description: '' })];
    expect(filterLines(lines, { q: 'press' }).map((l) => l.id)).toEqual(['l2']);
    expect(filterLines(lines, { stage: 'due' }).map((l) => l.id)).toEqual(['l2']);
    expect(filterLines(lines, { stamp: 'Operations' }).map((l) => l.id)).toEqual(['l1']);
    expect(filterLines(lines, { group: 'Office' }).map((l) => l.id)).toEqual(['l2']);
    expect(filterLines(lines, {}).length).toBe(2);
  });
});
