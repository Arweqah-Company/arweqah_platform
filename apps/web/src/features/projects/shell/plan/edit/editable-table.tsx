import { formatLink, type PlanDateMode, type PlanRowDto, type PlanTone, type PlanToneNames } from '@arweqah-platform/shared';
import { ArrowDown, ArrowUp, CornerDownRight, GripVertical, Link2, Plus } from 'lucide-react';
import { Fragment, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format-number';
import { toast } from 'sonner';
import { Badge, DateInput, RowAction, Select } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { toneLabel } from '../plan-tones';
import { ToneDot } from '../tone-dot';
import { ResizableTh } from '../column-widths';
import { subtreeEnd, type EditRow } from './plan-edit';
import { calcRows, type Ctx } from './plan-schedule-ops';
import { copyRange, type GridRange } from './plan-paste';
import { useCellRange } from './use-cell-range';
import { useGridClipboard } from './use-grid-clipboard';
import { RowContextMenu, type RowMenuAt } from './row-context-menu';
import { useDragRows } from './use-drag-rows';

const INDENT = ['ps-0', 'ps-4', 'ps-8', 'ps-12'] as const;
/** Enter in a cell moves to the same column of the next row. */
function enterDown(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const col = e.currentTarget.dataset.col;
  const next = e.currentTarget.closest('tr')?.nextElementSibling?.querySelector<HTMLElement>(`[data-col="${col}"]`);
  next?.focus();
}

const field = 'h-9 rounded-lg border border-neutral-200 bg-white px-2 text-sm focus-visible:border-link';

export interface EditableTableProps {
  rows: EditRow[];
  ctx: Ctx;
  team: { userId: string; nameAr: string; nameEn: string }[];
  lastLevel: number;
  selected: ReadonlySet<string>;
  focus: string | null;
  onSelect: (key: string, on: boolean) => void;
  onSelectAll: (on: boolean) => void;
  onPatch: (key: string, patch: Partial<EditRow>) => void;
  onAddChild: (index: number, level?: number) => void;
  /** Adds a stage at the end of the plan. */
  onAddRoot: () => void;
  onAddSibling: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onDelete: (index: number) => void;
  /** Drag and drop: the row at `from` goes before the row at `before`. */
  onDrop: (from: number, before: number) => void;
  /** Dates typed by hand, or calculated (then the date cells are read-only). */
  dateMode: PlanDateMode;
  /** The duration of the row at `index` in days (a parent spreads it over its activities). */
  onDuration: (index: number, days: number) => void;
  /** Opens the dependencies window of the row at `index`. */
  onOpenDeps: (index: number) => void;
  /** The typed «3FS+2» text of a row: tells why when it cannot be read. */
  onLinksText: (key: string, text: string, wbsToKey: ReadonlyMap<string, string>) => void;
  canDeps: boolean;
  /** Row colours: paint the row at `index` (and the ticked rows with it), and open the window that names the colours. Absent without the edit key. */
  tones?: { names: PlanToneNames; paint: (index: number, tone: PlanTone | null) => void; rename: () => void };
  /** What the selected block of cells can do: take pasted text, clear, fill down. Absent without the edit key. */
  grid?: { paste: (text: string, range: GridRange) => void; clear: (range: GridRange) => void; fillDown: (range: GridRange) => void };
  /** The keys of the row actions (the menu of a right click shows only what they allow). */
  can?: { create: boolean; move: boolean; delete: boolean };
  /** Beside the chart: no frame of its own, rows of the chart's height, and no «add» rows (they would push the chart out of line). */
  beside?: boolean;
}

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
        <ToneDot tone={row.tone} label={props.tones ? toneLabel(row.tone as PlanTone, props.tones.names, (x) => t(`plan.tone.${x}`)) : undefined} />
        <input data-col="name" onKeyDown={enterDown} autoFocus={props.focus === row.key} aria-label={t('plan.edit.nameOf', { n: calc.num })} className={`${field} w-full min-w-40 ${row.level < 2 ? 'font-bold' : ''}`} value={row.name} onChange={(e) => props.onPatch(row.key, { name: e.target.value })} />
        {calc.leaf && row.milestone && <Badge tone="warning">{t('plan.milestone')}</Badge>}
        {calc.conflict && <Badge tone="danger">{t('plan.conflict')}</Badge>}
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
      <Select aria-label={t('plan.edit.assigneeOf', { n: calc.num })} value={row.assigneeUserId ?? ''} onChange={(e) => props.onPatch(row.key, { assigneeUserId: e.target.value || null })}>
        <option value="">—</option>
        {props.team.map((m) => <option key={m.userId} value={m.userId}>{name(m)}</option>)}
      </Select>
    </td>
  );
}

/** A typed date must be a working day of the project's calendar (PLN-20); a half-typed one passes. Null when it is refused. */
function workingDay(value: string, props: EditableTableProps, say: (code: string) => void): string | null | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || props.ctx.cal.isWorking(value)) return value || null;
  say('PLN-20');
  return undefined;
}

/** A date cell: a date box for a leaf, the calculated date (grey) for a parent. */
function DateCell({ row, calc, props, which }: CellProps & { which: 'start' | 'end' }) {
  const { t } = useTranslation('projects');
  if (!calc.leaf || props.dateMode === 'auto') return <td className={td}><span dir="ltr" className="text-muted">{calc[which] ?? '—'}</span></td>;
  return (
    <td className={td}>
      <DateInput aria-label={t(`plan.edit.${which}Of`, { n: calc.num })} min={which === 'end' ? (row.start ?? undefined) : undefined} value={row[which] ?? ''} onChange={(e) => { const v = workingDay(e.target.value, props, (c) => toast.error(t(`plan.edit.error.${c}`))); if (v !== undefined) props.onPatch(row.key, { [which]: v }); }} />
    </td>
  );
}

const EXTRA_DATES = ['actualStart', 'actualEnd', 'noEarlierThan', 'bindingDate'] as const;

/** The actual dates and the two constraints: a date box for a row with nothing under it (empty means none). */
function ExtraDateCell({ row, calc, props, field: which }: CellProps & { field: (typeof EXTRA_DATES)[number] }) {
  const { t } = useTranslation('projects');
  if (!calc.leaf) return <td className={td} />;
  return (
    <td className={td}>
      <DateInput aria-label={t(`plan.edit.${which}Of`, { n: calc.num })} value={row[which] ?? ''} onChange={(e) => { const v = which === 'bindingDate' ? workingDay(e.target.value, props, (c) => toast.error(t(`plan.edit.error.${c}`))) : e.target.value || null; if (v !== undefined) props.onPatch(row.key, { [which]: v }); }} />
    </td>
  );
}

/** The free note of a row (any level, up to 300 characters). */
function NoteCell({ row, calc, props }: CellProps) {
  const { t } = useTranslation('projects');
  return (
    <td className={td}>
      <input onKeyDown={enterDown} maxLength={300} aria-label={t('plan.edit.noteOf', { n: calc.num })} className={`${field} w-48`} value={row.note} onChange={(e) => props.onPatch(row.key, { note: e.target.value })} />
    </td>
  );
}

/** Days: a number box (a parent spreads what is typed over its activities). */
function DurationCell({ calc, index, props }: { calc: PlanRowDto; index: number; props: EditableTableProps }) {
  const { t } = useTranslation('projects');
  return (
    <td className={td}>
      <input data-col="days" onKeyDown={enterDown} type="number" min={1} dir="ltr" aria-label={t('plan.edit.daysOf', { n: calc.num })} className={`${field} w-16`} value={calc.days || ''} onChange={(e) => e.target.value && props.onDuration(index, Number(e.target.value))} />
    </td>
  );
}

/** «Depends on»: the links as text (`3FS+2`, typed or read) and the link icon that opens the window; only a row with nothing under it takes links. */
function DepsCell({ row, calc, props, index }: CellProps & { index: number }) {
  const { t } = useTranslation('projects');
  const text = calc.dependencies.map((d) => formatLink(d.predecessorNum, d.type, d.lag)).join(', ');
  const wbs = new Map(calcRows(props.rows, props.ctx).map((r, i) => [String(r.num), (props.rows[i] as EditRow).key]));
  if (!calc.leaf) return <td className={td} />;
  return (
    <td className={td}>
      <span className="flex items-center gap-1">
        <input data-col="deps" key={text} onKeyDown={enterDown} dir="ltr" aria-label={t('plan.edit.depsOf', { n: calc.num })} disabled={!props.canDeps} className={`${field} w-28`} defaultValue={text} onBlur={(e) => e.target.value.trim() !== text && props.onLinksText(row.key, e.target.value, wbs)} />
        {props.canDeps && <RowAction label={t('plan.edit.openDeps')} icon={Link2} onClick={() => props.onOpenDeps(index)} />}
      </span>
    </td>
  );
}

function ProgressEditCell({ row, calc, props }: CellProps) {
  const { t } = useTranslation('projects');
  if (!calc.leaf) return <td className={td}><span dir="ltr" className="text-muted">{formatNumber(Math.round(calc.progress))}%</span></td>;
  return (
    <td className={td}>
      <input data-col="progress" onKeyDown={enterDown} type="number" min={0} max={100} dir="ltr" aria-label={t('plan.progressOf', { name: row.name })} className={`${field} w-16`} value={row.progress} onChange={(e) => props.onPatch(row.key, { progress: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) })} />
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
  const calc = calcRows(props.rows, props.ctx);
  const scope = useRef<HTMLDivElement>(null);
  const cells = useCellRange(scope, props.rows.length);
  const { i18n } = useTranslation('projects');
  const person = (id: string) => { const m = props.team.find((x) => x.userId === id); return m ? ((i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr) : ''; };
  useGridClipboard(scope, props.grid ? cells.range : null, cells.multi, { copy: (r) => copyRange(props.rows, calc, r, person), paste: (text, r) => props.grid?.paste(text, r), clear: (r) => props.grid?.clear(r), fillDown: (r) => props.grid?.fillDown(r) });
  const head = 'whitespace-nowrap bg-neutral-50 px-2 py-2.5 text-start text-sm font-medium text-muted';
  const all = props.rows.length > 0 && props.rows.every((r) => props.selected.has(r.key));
  return (
    <div ref={scope} className={props.beside ? '' : 'max-h-[70vh] overflow-auto rounded-3xl border border-neutral-200 bg-white'}>
      <table className="[&_td[data-sel=true]]:bg-petrol-100 w-full min-w-[110rem] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">{t('shell.tab.plan')}</caption>
        <thead className="sticky top-0 z-10">
          <tr className={props.beside ? 'h-14' : ''}>
            <th scope="col" className={head}><span className="sr-only">{t('plan.edit.grip')}</span></th>
            <th scope="col" className={head}><input type="checkbox" className="size-5 accent-petrol-800" aria-label={t('plan.edit.selectAll')} checked={all} onChange={(e) => props.onSelectAll(e.target.checked)} /></th>
            <ResizableTh id="wbs" className={head}>#</ResizableTh>
            {(['item', 'assignee', 'start', 'end', 'days', 'progress', 'deps'] as const).map((c) => <ResizableTh key={c} id={c} className={head}>{t(`plan.col.${c}`)}</ResizableTh>)}
            {EXTRA_DATES.map((f) => <ResizableTh key={f} id={f} className={head}>{t(`plan.col.${f}`)}</ResizableTh>)}
            <ResizableTh id="note" className={head}>{t('plan.col.note')}</ResizableTh>
            <th scope="col" className={head}>{t('plan.edit.actions')}</th>
          </tr>
        </thead>
        <BodyRows props={props} calc={calc} />
      </table>
    </div>
  );
}

/** After the last row of a parent's subtree: a faint row «+ <the kind of row that goes there>» that adds it in that place. The very end of the table has «+ stage». */
function ghostsAfter(rows: EditRow[], index: number, lastLevel: number): { parent: number | null; level: number }[] {
  const out: { parent: number | null; level: number }[] = [];
  for (let p = index; p >= 0; p -= 1) {
    const row = rows[p] as EditRow;
    if (subtreeEnd(rows, p) === index + 1 && subtreeEnd(rows, p) > p + 1 && row.level + 1 <= lastLevel) out.push({ parent: p, level: row.level + 1 });
  }
  if (index === rows.length - 1) out.push({ parent: null, level: 0 });
  return out;
}

const GHOST_KEYS = ['stage', 'deliverable', 'general', 'detailed'] as const;

function GhostRow({ level, onClick }: { level: number; onClick: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <tr className="bg-neutral-50/50">
      <td colSpan={15} className="border-t border-neutral-200 px-2 py-1">
        <button type="button" onClick={onClick} className={`flex w-full max-w-sm items-center gap-2 rounded-lg border border-dashed border-transparent px-2 py-1 text-start text-xs font-semibold text-muted hover:border-link hover:bg-petrol-50 hover:text-link ${INDENT[level] ?? INDENT[3]}`}>
          <span aria-hidden className="grid size-5 place-items-center rounded-full border border-neutral-500 bg-white text-link">+</span>
          {t(`plan.edit.ghost.${GHOST_KEYS[level] ?? 'detailed'}`)}
        </button>
      </td>
    </tr>
  );
}

/** The rows, each with a grip to drag it (it takes its subtree along) and a drop line, and the faint «add» rows in the places where a row can be added. */
function BodyRows({ props, calc }: { props: EditableTableProps; calc: PlanRowDto[] }) {
  const drag = useDragRows(props.onDrop);
  const addTo = (parent: number | null, level: number) => (parent === null ? props.onAddRoot() : props.onAddChild(parent, level));
  const [menu, setMenu] = useState<RowMenuAt | null>(null);
  const onContextMenu = (e: React.MouseEvent<HTMLTableSectionElement>) => {
    const index = Number((e.target as HTMLElement).closest<HTMLElement>('tr[data-row]')?.dataset.row ?? -1);
    if (index < 0 || (e.target as HTMLElement).closest('input,textarea,select')) return;
    e.preventDefault();
    setMenu({ index, x: e.clientX, y: e.clientY });
  };
  return (
    <tbody onContextMenu={onContextMenu}>
      {props.rows.map((row, index) => <RowWithGhosts key={row.key} row={row} index={index} props={props} calc={calc} drag={drag} addTo={addTo} />)}
      <RowContextMenu at={menu} props={props} onClose={() => setMenu(null)} />
    </tbody>
  );
}

/** One row of the table with the faint «add» rows that come after it. */
function RowWithGhosts({ row, index, props, calc, drag, addTo }: { row: EditRow; index: number; props: EditableTableProps; calc: PlanRowDto[]; drag: ReturnType<typeof useDragRows>; addTo: (parent: number | null, level: number) => void }) {
  const { t } = useTranslation('projects');
  const here = calc[index] as PlanRowDto;
  const tone = props.selected.has(row.key) ? 'bg-petrol-50' : here.leaf ? '' : 'bg-neutral-50';
  return (
    <Fragment>
      <tr data-row={index} className={`${tone} ${props.beside ? 'h-[58px]' : ''} ${drag.over === index ? 'shadow-[inset_0_2px_0_var(--color-link)]' : ''}`} {...drag.row(index)}>
        <td className="border-t border-neutral-200 px-1 py-1.5">
          <span aria-hidden {...drag.grip(index)} title={t('plan.edit.dragHint')} className="grid size-7 cursor-grab place-items-center rounded-md text-muted hover:bg-neutral-50"><GripVertical className="size-4" /></span>
        </td>
        <td className="border-t border-neutral-200 px-2 py-1.5"><input type="checkbox" className="size-5 accent-petrol-800" aria-label={t('plan.edit.select', { n: here.num })} checked={props.selected.has(row.key)} onChange={(e) => props.onSelect(row.key, e.target.checked)} /></td>
        <td className="border-t border-neutral-200 px-2 py-1.5 text-muted"><span dir="ltr">{here.num}</span></td>
        <NameCell row={row} calc={here} props={props} />
        <AssigneeCell row={row} calc={here} props={props} />
        <DateCell row={row} calc={here} props={props} which="start" />
        <DateCell row={row} calc={here} props={props} which="end" />
        <DurationCell calc={here} index={index} props={props} />
        <ProgressEditCell row={row} calc={here} props={props} />
        <DepsCell row={row} calc={here} props={props} index={index} />
        {EXTRA_DATES.map((f) => <ExtraDateCell key={f} row={row} calc={here} props={props} field={f} />)}
        <NoteCell row={row} calc={here} props={props} />
        <RowButtons row={row} props={props} index={index} />
      </tr>
      {!props.beside && ghostsAfter(props.rows, index, props.lastLevel).map((g) => <GhostRow key={`${g.parent}-${g.level}`} level={g.level} onClick={() => addTo(g.parent, g.level)} />)}
    </Fragment>
  );
}
