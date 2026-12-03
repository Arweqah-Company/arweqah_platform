import { CorePermission, type ExpenseItemDto } from '@arweqah-platform/shared';
import { ListTree, Plus, Table2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Can, usePermissions } from '@/core/permissions/can';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { formatNumber } from '@/shared/lib/format-number';
import { useListPage } from '@/shared/lib/use-list-page';
import { useViewMode } from '@/shared/lib/use-view-mode';
import { Button, DataTable, ListToolbar, PageHeader, StatTile, type ViewChoice } from '@/shared/ui';
import { useExpenseItems } from './api';
import { ExpenseDialogs } from './expense-dialogs';
import { useExpenseImport } from './expense-import';
import { useExpenseColumns, useExpenseExportColumns, useExpenseFilterFields } from './expense-list';
import { ExpenseRowActions, type ExpenseDialogState } from './expense-row-actions';
import { expenseTotals, narrowExpenses, parentsOf, type ExpenseMode, type ExpenseTotals } from './expense-tree';

const MODES = { modes: ['tree', 'flat'] as const, phoneDefault: 'flat' as const };

/** The four cards on top: items used in budgets, the budget across projects, the spending and its share, and the biggest budget item. */
function ExpenseCards({ totals }: { totals: ExpenseTotals }) {
  const { t } = useTranslation('expense-items');
  const percent = totals.budget ? Math.round((totals.spent / totals.budget) * 100) : 0;
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatTile label={t('cards.used')} value={formatNumber(totals.used)} hint={t('cards.usedOf', { total: formatNumber(totals.selectable) })} />
      <StatTile label={t('cards.budget')} value={formatNumber(totals.budget)} />
      <StatTile label={t('cards.spent')} value={formatNumber(totals.spent)} hint={t('cards.spentShare', { percent: formatNumber(percent) })} />
      <StatTile label={t('cards.top')} value={totals.top?.name ?? '—'} hint={totals.top ? `${formatNumber(totals.top.budget)} ${t('currency')}` : undefined} />
    </div>
  );
}

/** Open all / close all (tree only), then export and import: each button shows only for the person who holds its key. */
function ExpenseToolbarActions({ rows, mode, onOpenAll, onCloseAll }: { rows: ExpenseItemDto[]; mode: ExpenseMode; onOpenAll: () => void; onCloseAll: () => void }) {
  const { t } = useTranslation('expense-items');
  const importing = useExpenseImport();
  const { can } = usePermissions();
  const exportColumns = useExpenseExportColumns();
  return (
    <>
      {mode === 'tree' && (
        <>
          <Button variant="secondary" size="sm" onClick={onOpenAll}>{t('openAll')}</Button>
          <Button variant="secondary" size="sm" onClick={onCloseAll}>{t('closeAll')}</Button>
        </>
      )}
      <ExchangeButtons permissions={{ export: CorePermission.ExpenseItemsExport, import: CorePermission.ExpenseItemsImport }} exporting={{ columns: exportColumns, filename: 'expense-items', pageRows: rows, total: rows.length, loadAll: async () => rows }} importing={can(CorePermission.ExpenseItemsImport) ? importing : undefined} />
    </>
  );
}

/** The expense catalog, one for every project: a tree (or a flat table) of stamps, groups and items with their figures across the projects. A click on a row opens the node's statistics. */
export function ExpenseItemsPage() {
  const { t } = useTranslation('expense-items');
  const { can } = usePermissions();
  const items = useExpenseItems();
  const fields = useExpenseFilterFields();
  const list = useListPage('expense-items');
  const [mode, setMode] = useViewMode<ExpenseMode>('expense-items', MODES);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [dialog, setDialog] = useState<ExpenseDialogState>(null);
  const all = items.data ?? [];
  const totals = expenseTotals(all);
  const toggle = (id: string) => setOpen((prev) => { const next = new Set(prev); if (!next.delete(id)) next.add(id); return next; });
  const columns = useExpenseColumns({ mode, open, toggle, totalBudget: totals.budget });
  const rows = items.data && narrowExpenses(all, { term: list.term, level: list.filters.values.level, usage: list.filters.values.usage }, mode, open);
  const views: ViewChoice[] = [{ id: 'tree', label: t('view.tree'), icon: ListTree }, { id: 'flat', label: t('view.flat'), icon: Table2 }];
  const canStats = can(CorePermission.ExpenseItemsStats);
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} actions={<Can permission={CorePermission.ExpenseItemsCreate}><Button onClick={() => setDialog({ kind: 'edit', node: null, parent: null })}><Plus className="size-4" aria-hidden />{t('add')}</Button></Can>} />
      {canStats && <ExpenseCards totals={totals} />}
      <DataTable<ExpenseItemDto>
        listKey="expense-items"
        caption={t('title')}
        view={mode === 'tree' ? 'table' : undefined}
        toolbar={<ListToolbar listKey="expense-items" {...list.toolbar({ label: t('searchLabel'), placeholder: t('searchPlaceholder') }, fields, false)} view={{ value: mode, onChange: setMode as (m: never) => void, choices: views }} actions={<ExpenseToolbarActions rows={rows ?? []} mode={mode} onOpenAll={() => setOpen(new Set(parentsOf(all)))} onCloseAll={() => setOpen(new Set())} />} />}
        rows={rows}
        isLoading={items.isPending}
        error={items.error}
        rowKey={(n) => n.id}
        onRowClick={canStats ? (n) => setDialog({ kind: 'stats', node: n }) : undefined}
        actions={(n) => <ExpenseRowActions node={n} onOpen={setDialog} />}
        columns={columns}
      />
      {items.data && <p className="mt-3 text-sm text-muted">{t('footer', { nodes: formatNumber(totals.nodes), selectable: formatNumber(totals.selectable) })}</p>}
      <ExpenseDialogs open={dialog} setOpen={setDialog} />
    </>
  );
}
