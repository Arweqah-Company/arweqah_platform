import type { ExpenseItemDto, ExpenseLevel, ExpenseStage } from '@arweqah-platform/shared';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { cn } from '@/shared/lib/cn';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, type Column, type FilterField } from '@/shared/ui';
import type { ExpenseMode } from './expense-tree';

const LEVEL_TONE = { 1: 'info', 2: 'warning', 3: 'neutral' } as const;
export const STAGE_TONE: Record<ExpenseStage, 'neutral' | 'warning' | 'success' | 'info' | 'danger'> = { planned: 'neutral', due: 'warning', spent: 'success', unsettled: 'info', cancelled: 'danger' };
/** The tree indent by level: (level - 1) x 1.4rem + .8rem, written as fixed classes so the design check sees no inline style. */
const INDENT = { 1: 'ps-[0.8rem]', 2: 'ps-[2.2rem]', 3: 'ps-[3.6rem]' } as const;

/** A figure in riyals; zero is a dash. */
const money = (value: number) => (value ? <span dir="ltr">{formatNumber(value)}</span> : '—');

export interface TreeState {
  mode: ExpenseMode;
  open: ReadonlySet<string>;
  toggle: (id: string) => void;
  totalBudget: number;
}

/** The name of a level in the language of the screen. */
export function useLevelName(): (level: ExpenseLevel) => string {
  const { t } = useTranslation('expense-items');
  return (level) => t(`level.${level}`);
}

export function useStageName(): (stage: ExpenseStage) => string {
  const { t } = useTranslation('expense-items');
  return (stage) => t(`stage.${stage}`);
}

/** The filters of the list: the level (stamp, group, item) and whether a project uses the node. */
export function useExpenseFilterFields(): FilterField[] {
  const { t } = useTranslation('expense-items');
  const levelName = useLevelName();
  return [
    { id: 'level', label: t('level.label'), type: 'select', options: ([1, 2, 3] as const).map((l) => ({ value: String(l), label: levelName(l) })) },
    { id: 'usage', label: t('usage.label'), type: 'select', options: [{ value: 'used', label: t('usage.used') }, { value: 'unused', label: t('usage.unused') }] },
  ];
}

/** The open / close button of a node with children (a spacer for a node without), square so the names line up; the arrow points to the text's side when closed and down when open. */
function Toggle({ node, state }: { node: ExpenseItemDto; state: TreeState }) {
  const { t } = useTranslation('expense-items');
  const open = state.open.has(node.id);
  if (node.childrenCount === 0) return <span className="inline-block size-6 shrink-0" />;
  return (
    <button type="button" aria-expanded={open} aria-label={t(open ? 'collapse' : 'expand', { name: node.name })} onClick={() => state.toggle(node.id)} className="grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-neutral-50 hover:text-fg">
      <ChevronRight className={cn('size-4 transition-transform', open ? 'rotate-90' : 'rtl:-scale-x-100')} aria-hidden />
    </button>
  );
}

/** The name with its place in the tree: indent by level, the open / close button, and the «picked directly» mark; the flat table shows the parents' path under the name. */
function NameCell({ node, state }: { node: ExpenseItemDto; state: TreeState }) {
  const { t } = useTranslation('expense-items');
  const tree = state.mode === 'tree';
  return (
    <div className={tree ? INDENT[node.level] : undefined}>
      <div className="flex items-center gap-1">
        {tree && <Toggle node={node} state={state} />}
        <span className={cn(node.level < 3 && 'font-semibold')}>{node.name}</span>
        {node.selectable && node.level === 2 && <Badge>{t('selectDirectly')}</Badge>}
      </div>
      {!tree && node.path.length > 1 && <div className="mt-0.5 ps-[0.8rem] text-xs text-muted">{node.path.slice(0, -1).join(' › ')}</div>}
    </div>
  );
}

/** How much of the budget the node has spent: a bar that turns orange when it is over. */
function SpendingBar({ node }: { node: ExpenseItemDto }) {
  const { t } = useTranslation('expense-items');
  if (!node.budget) return <>—</>;
  const percent = Math.min(100, (node.spent / node.budget) * 100);
  const over = node.spent > node.budget;
  return (
    <svg role="progressbar" aria-label={t('spending')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} viewBox="0 0 100 4" preserveAspectRatio="none" className="h-2 w-28 overflow-hidden rounded-full bg-neutral-50 ring-1 ring-neutral-200 rtl:-scale-x-100">
      <rect x={0} y={0} width={percent} height={4} className={over ? 'fill-orange-500' : 'fill-petrol-800'} />
    </svg>
  );
}

/** The non-zero stages of the node's lines, as small badges: «name n». */
export function StageBadges({ node }: { node: ExpenseItemDto }) {
  const stageName = useStageName();
  const shown = node.byStage.filter((s) => s.count > 0);
  if (!shown.length) return <>—</>;
  return <div className="flex flex-wrap gap-1">{shown.map((s) => <Badge key={s.stage} tone={STAGE_TONE[s.stage]}>{stageName(s.stage)} {formatNumber(s.count)}</Badge>)}</div>;
}

export function useExpenseColumns(state: TreeState): Column<ExpenseItemDto>[] {
  const { t } = useTranslation('expense-items');
  const levelName = useLevelName();
  const share = (n: ExpenseItemDto) => (n.budget && state.totalBudget ? `${formatNumber(Math.round((n.budget / state.totalBudget) * 1000) / 10)}%` : '—');
  return [
    { id: 'name', header: t('name'), cell: (n) => <NameCell node={n} state={state} /> },
    { id: 'level', header: t('level.label'), cell: (n) => <Badge tone={LEVEL_TONE[n.level]}>{levelName(n.level)}</Badge> },
    { id: 'projects', header: t('projects'), cell: (n) => (n.projects ? <span dir="ltr">{formatNumber(n.projects)}</span> : '—') },
    { id: 'budget', header: t('budget'), cell: (n) => money(n.budget) },
    { id: 'share', header: t('share'), cell: (n) => <span dir="ltr">{share(n)}</span> },
    { id: 'spent', header: t('spent'), cell: (n) => money(n.spent) },
    { id: 'spending', header: t('spending'), cell: (n) => <SpendingBar node={n} /> },
    { id: 'stages', header: t('stages'), cell: (n) => <StageBadges node={n} /> },
  ];
}

/** What the export carries: the code (kept by the API, shown here only), name, level, path and the figures. */
export function useExpenseExportColumns(): ExportColumn<ExpenseItemDto>[] {
  const { t } = useTranslation('expense-items');
  const levelName = useLevelName();
  return [
    { id: 'code', header: t('code'), value: (n) => n.code },
    { id: 'name', header: t('name'), value: (n) => n.name },
    { id: 'level', header: t('level.label'), value: (n) => levelName(n.level) },
    { id: 'path', header: t('path'), value: (n) => n.path.join(' › ') },
    { id: 'projects', header: t('projects'), value: (n) => n.projects },
    { id: 'budget', header: t('budget'), value: (n) => n.budget },
    { id: 'spent', header: t('spent'), value: (n) => n.spent },
  ];
}
