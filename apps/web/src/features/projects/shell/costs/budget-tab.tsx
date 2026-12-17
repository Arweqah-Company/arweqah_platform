import type { BudgetLineDto, ProjectCostsDto } from '@arweqah-platform/shared';
import { LayoutGrid, ListTree, PenLine, Plus, Table2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { useListPage } from '@/shared/lib/use-list-page';
import { useViewMode } from '@/shared/lib/use-view-mode';
import { Button, ConfirmDialog, DataTable, ListToolbar, RowAction, ViewSwitch, type Column, type FilterField } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useCostCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { BudgetFormDialog } from './budget-form-dialog';
import { useBudgetImport } from './budget-import';
import { StageBadge, StageChips } from './cost-stage';
import { filterLines, pathText, stageCounts } from './costs-model';
import { DeliverableView } from './deliverable-view';

type Mode = 'table' | 'cards' | 'deliverable';
type Open = { kind: 'add' } | { kind: 'edit'; line: BudgetLineDto } | { kind: 'delete'; line: BudgetLineDto } | null;
const num = (n: number) => <span dir="ltr">{formatNumber(n)}</span>;

function useBudgetColumns(onOpenDeliverable: (id: string) => void): { columns: Column<BudgetLineDto>[]; exportColumns: ExportColumn<BudgetLineDto>[] } {
  const { t } = useTranslation('projects');
  return {
    columns: [
      { id: 'deliverable', header: t('costs.col.deliverable'), cell: (l) => <span className="flex flex-col items-start"><button type="button" className="font-bold text-link hover:underline" onClick={() => onOpenDeliverable(l.deliverableId)}>{l.deliverableName}</button><span className="text-xs text-muted" dir="ltr">{l.deliverableCode}</span></span> },
      { id: 'item', header: t('costs.col.item'), cell: (l) => <span className="flex flex-col"><b>{l.description || l.itemName}</b><span className="text-xs text-muted">{l.description ? `${l.itemName} · ` : ''}{pathText(l)}</span></span> },
      { id: 'stage', header: t('costs.col.stage'), cell: (l) => <StageBadge stage={l.stage} /> },
      { id: 'budget', header: t('costs.col.budget'), cell: (l) => (l.stage === 'cancelled' ? '—' : num(l.planned)) },
      { id: 'spent', header: t('costs.col.spent'), cell: (l) => num(l.spent ?? 0) },
      { id: 'remaining', header: t('costs.col.remaining'), cell: (l) => (l.stage === 'cancelled' ? '—' : num(l.remaining)) },
      { id: 'date', header: t('costs.col.date'), cell: (l) => <span dir="ltr" className="text-sm">{l.expectedOn ? formatDate(l.expectedOn) : '—'}</span> },
      { id: 'beneficiary', header: t('costs.col.beneficiary'), cell: (l) => l.beneficiary || '—' },
    ],
    exportColumns: [
      { id: 'deliverable', header: t('costs.col.deliverable'), value: (l) => `${l.deliverableCode} ${l.deliverableName}` },
      { id: 'item', header: t('costs.col.item'), value: (l) => l.itemName },
      { id: 'path', header: t('costs.col.path'), value: (l) => l.path.join(' › ') },
      { id: 'stage', header: t('costs.col.stage'), value: (l) => t(`costs.stage.${l.stage}`) },
      { id: 'budget', header: t('costs.col.budget'), value: (l) => String(l.planned) },
      { id: 'spent', header: t('costs.col.spent'), value: (l) => String(l.spent ?? 0) },
      { id: 'remaining', header: t('costs.col.remaining'), value: (l) => String(l.remaining) },
      { id: 'date', header: t('costs.col.date'), value: (l) => l.expectedOn ?? '' },
      { id: 'beneficiary', header: t('costs.col.beneficiary'), value: (l) => l.beneficiary },
    ],
  };
}

function DeleteWindow({ projectId, line, onClose }: { projectId: string; line: BudgetLineDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useCostCall(projectId);
  const confirm = async () => {
    try {
      await call.mutateAsync({ lineId: line.id, method: 'delete' });
      toast.success(t('costs.deleted'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return <ConfirmDialog open onOpenChange={(o) => !o && onClose()} tone="danger" title={t('costs.deleteTitle')} description={t('costs.deleteBody', { name: line.itemName, deliverable: line.deliverableName })} confirmLabel={tc('actions.delete')} onConfirm={confirm} />;
}

/** The search, the filters and the stage chip decide which lines show. */
function useBudgetList(data: ProjectCostsDto) {
  const { t } = useTranslation('projects');
  const list = useListPage('project-costs');
  const [stage, setStage] = useState('');
  const base = filterLines(data.lines, { q: list.term, ...list.filters.values });
  const names = (pick: (l: BudgetLineDto) => string | undefined) => [...new Set(data.lines.map(pick).filter(Boolean))] as string[];
  const fields: FilterField[] = [
    { id: 'deliverable', label: t('costs.col.deliverable'), type: 'select', options: data.deliverables.map((d) => ({ value: d.id, label: `${d.code} · ${d.name}` })) },
    { id: 'stamp', label: t('costs.filter.stamp'), type: 'select', options: names((l) => l.path[0]).map((s) => ({ value: s, label: s })) },
    { id: 'group', label: t('costs.filter.group'), type: 'select', options: names((l) => l.path[1]).map((g) => ({ value: g, label: g })) },
  ];
  return { list, stage, setStage, base, rows: stage ? base.filter((l) => l.stage === stage) : base, fields };
}

/** The dialog the person opened: add or edit (the form) or delete (a question). */
function Windows({ projectId, data, open, onClose }: { projectId: string; data: ProjectCostsDto; open: Open; onClose: () => void }) {
  if (open?.kind === 'delete') return <DeleteWindow projectId={projectId} line={open.line} onClose={onClose} />;
  return open ? <BudgetFormDialog projectId={projectId} data={data} line={open.kind === 'edit' ? open.line : null} onClose={onClose} /> : null;
}

/** The «Budget» tab: one table of every budget line, with the stage chips, the search and the filters above it; a click on a row opens the line to edit it and set its stage. */
export function BudgetTab({ projectId, data }: { projectId: string; data: ProjectCostsDto }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const [mode, setMode] = useViewMode<Mode>('project-costs-mode', { modes: ['table', 'cards', 'deliverable'], phoneDefault: 'cards' });
  const [open, setOpen] = useState<Open>(null);
  const [selected, setSelected] = useState('');
  const { columns, exportColumns } = useBudgetColumns((id) => { setSelected(id); setMode('deliverable'); });
  const { list, stage, setStage, base, rows, fields } = useBudgetList(data);
  const importing = useBudgetImport(projectId, data);
  const views = [{ id: 'table' as const, label: t('requests.views.table'), icon: Table2 }, { id: 'cards' as const, label: t('requests.views.cards'), icon: LayoutGrid }, { id: 'deliverable' as const, label: t('costs.views.deliverable'), icon: ListTree }];
  const live = rows.filter((l) => l.stage !== 'cancelled');
  const toolbar = (
    <ListToolbar {...list.toolbar({ label: t('costs.searchLabel'), placeholder: t('costs.searchPlaceholder') }, fields, false)} actions={<><ViewSwitch value={mode} onChange={setMode} choices={views} /><ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.costExport, import: PROJECT_KEYS.costImport }} importing={importing} exporting={{ columns: exportColumns, filename: 'project-budget', pageRows: rows, total: rows.length, loadAll: async () => rows }} /></>} />
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StageChips value={stage} counts={stageCounts(base)} total={base.length} onChange={setStage} />
        {can(PROJECT_KEYS.costAdd) && <Button data-tour="project-costs-new" onClick={() => setOpen({ kind: 'add' })}><Plus className="size-4" aria-hidden />{t('costs.new')}</Button>}
      </div>
      {mode === 'deliverable' ? (
        <DeliverableView items={data.deliverables} lines={data.lines} selected={selected} onSelect={setSelected} can={{ add: can(PROJECT_KEYS.costAdd), edit: can(PROJECT_KEYS.costEdit), delete: can(PROJECT_KEYS.costDelete) }} on={{ add: () => setOpen({ kind: 'add' }), edit: (line) => setOpen({ kind: 'edit', line }), remove: (line) => setOpen({ kind: 'delete', line }) }} />
      ) : (
      <DataTable<BudgetLineDto>
        caption={t('costs.tab.budget')} view={mode} toolbar={toolbar} rows={rows} empty={t('costs.empty')} rowKey={(l) => l.id} columns={columns}
        onRowClick={can(PROJECT_KEYS.costEdit) ? (l) => setOpen({ kind: 'edit', line: l }) : undefined}
        actions={(l) => <>{can(PROJECT_KEYS.costEdit) && <RowAction label={t('costs.editLine')} icon={PenLine} onClick={() => setOpen({ kind: 'edit', line: l })} />}{can(PROJECT_KEYS.costDelete) && <RowAction label={t('costs.deleteTitle')} icon={TrashBin} danger onClick={() => setOpen({ kind: 'delete', line: l })} />}</>}
      />
      )}
      <p className="text-sm font-bold" dir="auto">{t('costs.total', { n: live.length, sum: formatNumber(live.reduce((n, l) => n + l.planned, 0)) })}</p>
      <Windows projectId={projectId} data={data} open={open} onClose={() => setOpen(null)} />
    </div>
  );
}
