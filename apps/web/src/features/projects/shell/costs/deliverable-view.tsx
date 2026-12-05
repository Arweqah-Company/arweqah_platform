import type { BudgetLineDto, CostDeliverableDto } from '@arweqah-platform/shared';
import { PenLine, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { matchesText } from '@/shared/lib/text-match';
import { Badge, Button, ProgressBar, RowAction, SearchInput, StatTile } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { StageBadge } from './cost-stage';
import { percent } from './costs-model';

/** What one deliverable's lines add up to: the budget without the cancelled, what was spent, what remains and what is due. */
export function deliverableFigures(lines: BudgetLineDto[]) {
  const live = lines.filter((l) => l.stage !== 'cancelled');
  const budget = live.reduce((n, l) => n + l.planned, 0);
  const spent = live.reduce((n, l) => n + (l.spent ?? 0), 0);
  return { count: lines.length, budget, spent, remaining: budget - spent, due: live.filter((l) => l.stage === 'due').reduce((n, l) => n + l.planned, 0), over: spent > budget };
}

const num = (n: number) => <span dir="ltr">{formatNumber(n)}</span>;

/** The compact list of deliverables on the start side: code and name, the lines, the budget, the spending bar and an «over» mark. */
function DeliverableList({ items, linesOf, selected, onSelect }: { items: CostDeliverableDto[]; linesOf: (id: string) => BudgetLineDto[]; selected: string; onSelect: (id: string) => void }) {
  const { t } = useTranslation('projects');
  const [q, setQ] = useState('');
  const shown = items.filter((d) => matchesText([d.code, d.name], q));
  return (
    <div className="flex flex-col gap-2 lg:max-h-[34rem] lg:overflow-y-auto">
      <SearchInput aria-label={t('costs.byDeliverable.search')} placeholder={t('costs.byDeliverable.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="flex flex-col gap-2">
        {shown.map((d) => {
          const f = deliverableFigures(linesOf(d.id));
          return (
            <li key={d.id}>
              <button type="button" aria-pressed={selected === d.id} onClick={() => onSelect(d.id)} className={cn('flex w-full flex-col gap-1 rounded-2xl border p-3 text-start transition-colors', selected === d.id ? 'border-link bg-petrol-50' : 'border-neutral-200 bg-white hover:bg-neutral-50')}>
                <span className="flex items-center justify-between gap-2"><b className="text-sm"><span dir="ltr">{d.code}</span> · {d.name}</b>{f.over && <Badge tone="danger">{t('costs.byDeliverable.over')}</Badge>}</span>
                <span className="text-xs text-muted">{t('costs.byDeliverable.line', { n: f.count, budget: formatNumber(f.budget), spent: formatNumber(f.spent) })}</span>
                <ProgressBar value={percent(f.spent, f.budget)} label={t('costs.col.spent')} className="w-full" />
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="text-sm text-muted">{t('costs.byDeliverable.none')}</p>}
      <p className="text-xs text-muted">{t('costs.byDeliverable.footer', { n: shown.length, m: items.length })}</p>
    </div>
  );
}

/** The budget split by group of the catalog, each with its share of the deliverable's budget. */
function GroupShares({ lines }: { lines: BudgetLineDto[] }) {
  const { t } = useTranslation('projects');
  const live = lines.filter((l) => l.stage !== 'cancelled');
  const total = live.reduce((n, l) => n + l.planned, 0);
  const groups = [...new Set(live.map((l) => l.path[1] ?? l.path[0] ?? ''))];
  return (
    <section aria-label={t('costs.byDeliverable.groups')} className="rounded-2xl border border-neutral-200 p-3">
      <b className="text-sm">{t('costs.byDeliverable.groups')}</b>
      <ul className="mt-2 flex flex-col gap-1.5">
        {groups.map((g) => {
          const sum = live.filter((l) => (l.path[1] ?? l.path[0] ?? '') === g).reduce((n, l) => n + l.planned, 0);
          return <li key={g} className="flex items-center justify-between gap-3 text-sm"><span>{g}</span><span className="flex items-center gap-2">{num(sum)}<span dir="ltr" className="text-xs text-muted">{percent(sum, total)}%</span></span></li>;
        })}
      </ul>
    </section>
  );
}

interface DetailsProps {
  deliverable: CostDeliverableDto;
  lines: BudgetLineDto[];
  can: { add: boolean; edit: boolean; delete: boolean };
  on: { add: () => void; edit: (l: BudgetLineDto) => void; remove: (l: BudgetLineDto) => void };
}

/** The chosen deliverable: its title and «+ lines», four cards, the spending bar, the groups, and its lines with their stages. */
function DeliverableDetails({ deliverable, lines, can, on }: DetailsProps) {
  const { t } = useTranslation('projects');
  const f = deliverableFigures(lines);
  return (
    <div className="flex flex-col gap-3" data-tour="project-costs-deliverable">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="text-base font-bold"><span dir="ltr">{deliverable.code}</span> · {deliverable.name}</h3><p className="text-xs text-muted">{t('costs.byDeliverable.count', { n: f.count })}</p></div>
        {can.add && <Button size="sm" onClick={on.add}><Plus className="size-4" aria-hidden />{t('costs.byDeliverable.addLines')}</Button>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label={t('costs.col.budget')} value={formatNumber(f.budget)} />
        <StatTile label={t('costs.col.spent')} value={formatNumber(f.spent)} />
        <StatTile label={t('costs.col.remaining')} value={formatNumber(f.remaining)} tone={f.over ? 'attention' : 'neutral'} hint={f.over ? t('costs.byDeliverable.overHint') : undefined} />
        <StatTile label={t('costs.card.due')} value={formatNumber(f.due)} />
      </div>
      <ProgressBar value={percent(f.spent, f.budget)} label={t('costs.col.spent')} className="w-full" />
      <GroupShares lines={lines} />
      <ul className="flex flex-col gap-2">
        {lines.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 p-3 text-sm">
            <span className="flex flex-col"><b>{l.description || l.itemName}</b><span className="text-xs text-muted">{l.expectedOn ? t('costs.byDeliverable.on', { date: formatDate(l.expectedOn) }) : ''}{l.beneficiary ? ` ${t('costs.byDeliverable.to', { name: l.beneficiary })}` : ''}</span></span>
            <span className="flex items-center gap-3"><StageBadge stage={l.stage} />{num(l.planned)}
              {can.edit && <RowAction label={t('costs.editLine')} icon={PenLine} onClick={() => on.edit(l)} />}
              {can.delete && <RowAction label={t('costs.deleteTitle')} icon={TrashBin} danger onClick={() => on.remove(l)} />}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** «By deliverable»: the list of deliverables on one side and the chosen one in full on the other (the first is chosen at once). */
export function DeliverableView({ items, lines, selected, onSelect, can, on }: { items: CostDeliverableDto[]; lines: BudgetLineDto[]; selected: string; onSelect: (id: string) => void; can: DetailsProps['can']; on: DetailsProps['on'] }) {
  const { t } = useTranslation('projects');
  const linesOf = (id: string) => lines.filter((l) => l.deliverableId === id);
  const current = items.find((d) => d.id === selected) ?? items[0];
  if (!current) return <p className="text-sm text-muted">{t('costs.byDeliverable.none')}</p>;
  return (
    <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
      <DeliverableList items={items} linesOf={linesOf} selected={current.id} onSelect={onSelect} />
      <DeliverableDetails deliverable={current} lines={linesOf(current.id)} can={can} on={on} />
    </div>
  );
}
