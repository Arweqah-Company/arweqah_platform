import type { ExpenseItemDto, ExpenseStatsDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format-number';
import { Alert, Badge, Button, DetailsDialog, StatTile } from '@/shared/ui';
import { useExpenseStats } from './api';
import { STAGE_TONE, useStageName } from './expense-list';

const money = (value: number) => `${formatNumber(value)}`;

/** «By stage»: one tile per stage with the number of lines and their amount. */
function StageTiles({ stats }: { stats: ExpenseStatsDto }) {
  const { t } = useTranslation('expense-items');
  const stageName = useStageName();
  return (
    <section aria-label={t('byStage')}>
      <h3 className="mb-2 text-sm font-semibold">{t('byStage')}</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.byStage.map((s) => <StatTile key={s.stage} label={stageName(s.stage)} value={formatNumber(s.count)} hint={`${money(s.amount)} ${t('currency')}`} />)}
      </div>
    </section>
  );
}

/** «The items in the projects»: one row per budget line that uses the node; empty until project budgets exist. */
function LinesTable({ stats }: { stats: ExpenseStatsDto }) {
  const { t } = useTranslation('expense-items');
  const stageName = useStageName();
  return (
    <section aria-label={t('lines.title')}>
      <h3 className="mb-2 text-sm font-semibold">{t('lines.title')} ({formatNumber(stats.lines.length)})</h3>
      {stats.lines.length === 0 ? <p className="rounded-xl bg-neutral-50 p-3 text-sm text-muted">{t('lines.empty')}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-start text-xs text-muted">{(['project', 'deliverable', 'description', 'stage', 'budget', 'spent'] as const).map((c) => <th key={c} className="px-2 py-1 text-start font-medium">{t(`lines.${c}`)}</th>)}</tr></thead>
            <tbody>
              {stats.lines.map((l, i) => (
                <tr key={i} className="border-t border-neutral-200">
                  <td className="px-2 py-2">{l.project}</td>
                  <td className="px-2 py-2"><span dir="ltr">{l.deliverable}</span></td>
                  <td className="px-2 py-2">{l.description ?? '—'}</td>
                  <td className="px-2 py-2"><Badge tone={STAGE_TONE[l.stage]}>{stageName(l.stage)}</Badge></td>
                  <td className="px-2 py-2" dir="ltr">{l.stage === 'cancelled' ? '—' : money(l.budget)}</td>
                  <td className="px-2 py-2" dir="ltr">{l.spent ? money(l.spent) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function StatsBody({ id }: { id: string }) {
  const { t } = useTranslation('expense-items');
  const { data: stats, error } = useExpenseStats(id);
  if (error) return <Alert>{t('statsFailed')}</Alert>;
  if (!stats) return <p className="text-sm text-muted" role="status">{t('loading')}</p>;
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted">{stats.path.join(' › ')}</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={t('projects')} value={formatNumber(stats.projects)} />
        <StatTile label={t('budget')} value={money(stats.budget)} />
        <StatTile label={t('spent')} value={money(stats.spent)} />
        <StatTile label={t('remaining')} value={money(stats.remaining)} />
      </div>
      <StageTiles stats={stats} />
      <LinesTable stats={stats} />
    </div>
  );
}

/** The window of one node's statistics (the node has no page of its own): its path, four figures, the five stages and the lines that use it. */
export function ExpenseStatsDialog({ node, onClose }: { node: ExpenseItemDto; onClose: () => void }) {
  const { t } = useTranslation('expense-items');
  const { t: tc } = useTranslation();
  return (
    <DetailsDialog title={node.name} description={t('statsTitle')} rows={[]} onClose={onClose} footer={<Button variant="secondary" onClick={onClose}>{tc('actions.close')}</Button>}>
      <StatsBody id={node.id} />
    </DetailsDialog>
  );
}
