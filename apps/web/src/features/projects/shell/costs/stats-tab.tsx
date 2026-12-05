import { COST_LEVELS, type CostLevel, type CostLevelRowDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, DataTable, ProgressBar, SegmentedControl, StatTile, type Column } from '@/shared/ui';
import { useCostStats } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { percent } from './costs-model';

function useStatColumns(level: CostLevel) {
  const { t } = useTranslation('projects');
  const num = (n: number) => <span dir="ltr">{formatNumber(n)}</span>;
  const columns: Column<CostLevelRowDto>[] = [
    { id: 'name', header: t(`costs.stats.col.${level}`), cell: (r) => <b>{r.name}</b> },
    { id: 'path', header: t('costs.stats.col.path'), cell: (r) => <span className="text-sm text-muted">{r.path.join(' › ')}</span> },
    { id: 'lines', header: t('costs.stats.col.lines'), cell: (r) => num(r.lines) },
    { id: 'deliverables', header: t('costs.stats.col.deliverables'), cell: (r) => num(r.deliverables) },
    { id: 'budget', header: t('costs.col.budget'), cell: (r) => num(r.budget) },
    { id: 'share', header: t('costs.stats.col.share'), cell: (r) => <span dir="ltr">{r.share.toFixed(1)}%</span> },
    { id: 'spent', header: t('costs.col.spent'), cell: (r) => <span className="flex items-center gap-2">{num(r.spent)}<ProgressBar value={percent(r.spent, r.budget)} label={t('costs.col.spent')} tone={r.spent > r.budget ? 'petrol' : 'green'} /></span> },
    { id: 'stages', header: t('costs.stats.col.stages'), cell: (r) => <span className="flex flex-wrap gap-1">{r.byStage.filter((s) => s.count > 0).map((s) => <Badge key={s.stage} tone="neutral">{t(`costs.stage.${s.stage}`)} {s.count}</Badge>)}</span> },
  ];
  const exportColumns = columns.map((c) => ({ id: c.id as string, header: c.header, value: (r: CostLevelRowDto) => (c.id === 'path' ? r.path.join(' › ') : c.id === 'stages' ? r.byStage.map((s) => `${t(`costs.stage.${s.stage}`)} ${s.count}`).join(' | ') : c.id === 'name' ? r.name : String(r[c.id as 'lines' | 'deliverables' | 'budget' | 'share' | 'spent']))}));
  return { columns, exportColumns };
}

/** «Spending items»: the lines gathered by the catalog at one level (stamp, group or item), biggest budget first, with the four cards above. */
export function StatsTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const [level, setLevel] = useState<CostLevel>('item');
  const query = useCostStats(projectId, level, true);
  const rows = query.data ?? [];
  const { columns, exportColumns } = useStatColumns(level);
  const budget = rows.reduce((n, r) => n + r.budget, 0);
  const spent = rows.reduce((n, r) => n + r.spent, 0);
  const biggest = rows[0];
  const toolbar = (
    <>
      <SegmentedControl value={level} onChange={setLevel} label={t('costs.stats.level')} choices={COST_LEVELS.map((l) => ({ id: l, label: t(`costs.stats.by.${l}`) }))} />
      <ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.costExport }} exporting={{ columns: exportColumns, filename: 'project-spending-items', pageRows: rows, total: rows.length, loadAll: async () => rows }} />
    </>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={t('costs.stats.card.items')} value={rows.reduce((n, r) => n + r.lines, 0)} hint={t('costs.stats.card.nodes', { n: rows.length })} />
        <StatTile label={t('costs.card.budget')} value={formatNumber(budget)} hint={t('costs.sar')} />
        <StatTile label={t('costs.card.spent')} value={formatNumber(spent)} hint={t('costs.stats.card.ofBudget', { n: percent(spent, budget) })} />
        <StatTile label={t('costs.stats.card.biggest')} value={biggest ? formatNumber(biggest.budget) : '—'} hint={biggest?.name} />
      </div>
      <DataTable<CostLevelRowDto> caption={t('costs.tab.stats')} toolbar={toolbar} rows={query.data} empty={t('costs.stats.empty')} isLoading={query.isPending} error={query.error} rowKey={(r) => r.nodeId} columns={columns} />
    </div>
  );
}
