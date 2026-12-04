import { computeRows, type PlanRowDto, type PlanStoredItem } from '@arweqah-platform/shared';
import { ArrowDown, ArrowUp, CornerDownRight, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, DateInput, RowAction, Select } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import type { EditRow } from './plan-edit';

const INDENT = ['ps-0', 'ps-4', 'ps-8', 'ps-12'] as const;
const field = 'h-9 rounded-lg border border-neutral-200 bg-white px-2 text-sm focus-visible:border-link';

export interface EditableTableProps {
  rows: EditRow[];
  today: string;
  team: { userId: string; nameAr: string; nameEn: string }[];
  lastLevel: number;
  selected: ReadonlySet<string>;
  focus: string | null;
  onSelect: (key: string, on: boolean) => void;
  onSelectAll: (on: boolean) => void;
  onPatch: (key: string, patch: Partial<EditRow>) => void;
  onAddChild: (index: number) => void;
  onAddSibling: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onDelete: (index: number) => void;
}

/** The rows with their computed totals (a parent's dates and progress), for the cells that are not typed. */
const computed = (rows: EditRow[], today: string): PlanRowDto[] => computeRows(rows.map<PlanStoredItem>((r) => ({ id: r.key, parentId: null, level: r.level, name: r.name, start: r.start, end: r.end, progress: r.progress, assigneeUserId: r.assigneeUserId, milestone: r.milestone })), today, new Map());

interface CellProps {
  row: EditRow;
  calc: PlanRowDto;
  props: EditableTableProps;
}

const td = 'border-t border-neutral-200 px-2 py-1.5';

function NameCell({ row, calc, props }: CellProps) {
  const { t } = useTranslation('projects');
  return (
    <td className={td}>
      <span className={`flex items-center gap-1.5 ${INDENT[row.level] ?? INDENT[3]}`}>
        <input autoFocus={props.focus === row.key} aria-label={t('plan.edit.nameOf', { n: calc.wbs })} className={`${field} w-full min-w-40 ${row.level < 2 ? 'font-bold' : ''}`} value={row.name} onChange={(e) => props.onPatch(row.key, { name: e.target.value })} />
        {calc.leaf && row.milestone && <Badge tone="warning">{t('plan.milestone')}</Badge>}
      </span>
    </td>
  );
}

function AssigneeCell({ row, calc, props }: CellProps) {
  const { t, i18n } = useTranslation('projects');
  const name = (m: { nameAr: string; nameEn: string }) => (i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr;
  if (!calc.leaf) return <td className={td} />;
  return (
    <td className={td}>
      <Select aria-label={t('plan.edit.assigneeOf', { n: calc.wbs })} value={row.assigneeUserId ?? ''} onChange={(e) => props.onPatch(row.key, { assigneeUserId: e.target.value || null })}>
        <option value="">—</option>
        {props.team.map((m) => <option key={m.userId} value={m.userId}>{name(m)}</option>)}
      </Select>
    </td>
  );
}

/** A date cell: a date box for a leaf, the calculated date (grey) for a parent. */
function DateCell({ row, calc, props, which }: CellProps & { which: 'start' | 'end' }) {
  const { t } = useTranslation('projects');
  if (!calc.leaf) return <td className={td}><span dir="ltr" className="text-muted">{calc[which] ?? '—'}</span></td>;
  return (
    <td className={td}>
      <DateInput aria-label={t(`plan.edit.${which}Of`, { n: calc.wbs })} min={which === 'end' ? (row.start ?? undefined) : undefined} value={row[which] ?? ''} onChange={(e) => props.onPatch(row.key, { [which]: e.target.value || null })} />
    </td>
  );
}

function ProgressEditCell({ row, calc, props }: CellProps) {
  const { t } = useTranslation('projects');
  if (!calc.leaf) return <td className={td}><span dir="ltr" className="text-muted">{formatNumber(Math.round(calc.progress))}%</span></td>;
  return (
    <td className={td}>
      <input type="number" min={0} max={100} dir="ltr" aria-label={t('plan.progressOf', { name: row.name })} className={`${field} w-16`} value={row.progress} onChange={(e) => props.onPatch(row.key, { progress: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) })} />
    </td>
  );
}

function RowButtons({ row, props, index }: { row: EditRow; props: EditableTableProps; index: number }) {
  const { t } = useTranslation('projects');
  return (
    <td className={`${td} whitespace-nowrap`}>
      <span className="flex items-center">
        {row.level < props.lastLevel && <RowAction label={t('plan.edit.addUnder')} icon={CornerDownRight} onClick={() => props.onAddChild(index)} />}
        <RowAction label={t('plan.edit.addAfter')} icon={Plus} onClick={() => props.onAddSibling(index)} />
        <RowAction label={t('plan.edit.moveUp')} icon={ArrowUp} onClick={() => props.onMove(index, -1)} />
        <RowAction label={t('plan.edit.moveDown')} icon={ArrowDown} onClick={() => props.onMove(index, 1)} />
        <RowAction label={t('plan.edit.delete')} icon={TrashBin} danger onClick={() => props.onDelete(index)} />
      </span>
    </td>
  );
}

/** The plan table in edit mode: a box to tick each row, then the cells typed in place (name, person in charge, dates, progress) and the five icons of the row. A row with something under it shows totals instead of boxes. */
export function EditableTable(props: EditableTableProps) {
  const { t } = useTranslation('projects');
  const calc = computed(props.rows, props.today);
  const head = 'whitespace-nowrap bg-neutral-50 px-2 py-2.5 text-start text-sm font-medium text-muted';
  const all = props.rows.length > 0 && props.rows.every((r) => props.selected.has(r.key));
  return (
    <div className="max-h-[70vh] overflow-auto rounded-3xl border border-neutral-200 bg-white">
      <table className="w-full min-w-[64rem] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">{t('shell.tab.plan')}</caption>
        <thead className="sticky top-0 z-10">
          <tr>
            <th scope="col" className={head}><input type="checkbox" className="size-5 accent-petrol-800" aria-label={t('plan.edit.selectAll')} checked={all} onChange={(e) => props.onSelectAll(e.target.checked)} /></th>
            <th scope="col" className={head}>#</th>
            <th scope="col" className={head}>{t('plan.col.item')}</th>
            <th scope="col" className={head}>{t('plan.col.assignee')}</th>
            <th scope="col" className={head}>{t('plan.col.start')}</th>
            <th scope="col" className={head}>{t('plan.col.end')}</th>
            <th scope="col" className={head}>{t('plan.col.days')}</th>
            <th scope="col" className={head}>{t('plan.col.progress')}</th>
            <th scope="col" className={head}>{t('plan.edit.actions')}</th>
          </tr>
        </thead>
        <tbody>
          {props.rows.map((row, index) => (
            <tr key={row.key} className={props.selected.has(row.key) ? 'bg-petrol-50' : calc[index]?.leaf ? '' : 'bg-neutral-50'}>
              <td className="border-t border-neutral-200 px-2 py-1.5"><input type="checkbox" className="size-5 accent-petrol-800" aria-label={t('plan.edit.select', { n: calc[index]?.wbs })} checked={props.selected.has(row.key)} onChange={(e) => props.onSelect(row.key, e.target.checked)} /></td>
              <td className="border-t border-neutral-200 px-2 py-1.5 text-muted"><span dir="ltr">{calc[index]?.wbs}</span></td>
              <NameCell row={row} calc={calc[index] as PlanRowDto} props={props} />
              <AssigneeCell row={row} calc={calc[index] as PlanRowDto} props={props} />
              <DateCell row={row} calc={calc[index] as PlanRowDto} props={props} which="start" />
              <DateCell row={row} calc={calc[index] as PlanRowDto} props={props} which="end" />
              <td className={td}><span dir="ltr">{calc[index]?.days ? formatNumber(calc[index]?.days ?? 0) : '—'}</span></td>
              <ProgressEditCell row={row} calc={calc[index] as PlanRowDto} props={props} />
              <RowButtons row={row} props={props} index={index} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
