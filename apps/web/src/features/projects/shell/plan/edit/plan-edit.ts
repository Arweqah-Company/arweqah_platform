import { EVERY_DAY, type PlanItemInput, type WorkCalendar } from '@arweqah-platform/shared';

/** A row of the plan being edited: the saved fields and a `key` that stays the same while the row is edited (its id, or a made-up one for a new row). */
export type EditRow = PlanItemInput & { key: string };

/** Why an edit is refused, as a code the screen translates (`plan.edit.error.<code>`). */
export type EditError = 'selectLeaves' | 'selectOne' | 'selectTwo' | 'sameLevel' | 'firstInLevel' | 'lastInLevel' | 'noParent' | 'tooDeep' | 'stageIndent' | 'cannotMoveHere';
export type EditResult = { rows: EditRow[]; focus?: string } | { error: EditError };

export const isError = (r: EditResult): r is { error: EditError } => 'error' in r;


let counter = 0;
const session = Math.random().toString(36).slice(2, 7);
const newKey = () => `new-${session}-${(counter += 1)}`;

/** The index after the last row of the subtree that starts at `index`. */
export function subtreeEnd(rows: EditRow[], index: number): number {
  const level = (rows[index] as EditRow).level;
  let end = index + 1;
  while (end < rows.length && (rows[end] as EditRow).level > level) end += 1;
  return end;
}

/** Rows from saved items (a draft saved before dependencies existed has none); a row is known by its id, or by the ref it was saved with. */
export const toEditRows = (items: PlanItemInput[]): EditRow[] => items.map((i) => ({ ...i, dependencies: i.dependencies ?? [], key: i.id ?? i.ref ?? newKey() }));

/** A new row of a level, with the default name and five working days from today (a row with nothing under it needs dates). */
export function blankRow(level: number, today: string, names: readonly string[], cal: WorkCalendar = EVERY_DAY): EditRow {
  const start = cal.at(cal.first(today));
  return { key: newKey(), id: null, level, name: names[level] ?? names[3] ?? '', start, end: cal.finish(start, 5), progress: 0, assigneeUserId: null, milestone: false, ref: null, dependencies: [], actualStart: null, actualEnd: null, noEarlierThan: null, bindingDate: null, note: '', tone: null };
}

export interface InsertOptions {
  position: 'below' | 'above';
  today: string;
  cal?: WorkCalendar;
  names: readonly string[];
}

/** A new row of the same level as `index`, below its subtree or above it. */
export function insertSibling(rows: EditRow[], index: number, opts: InsertOptions): EditResult {
  const at = opts.position === 'below' ? subtreeEnd(rows, index) : index;
  const row = blankRow((rows[index] as EditRow).level, opts.today, opts.names, opts.cal);
  return { rows: [...rows.slice(0, at), row, ...rows.slice(at)], focus: row.key };
}

/** A new row one level under `index`, at the end of what is under it; refused past the project's last level. */
export function insertChild(rows: EditRow[], index: number, opts: { lastLevel: number; today: string; names: readonly string[]; cal?: WorkCalendar }): EditResult {
  const level = (rows[index] as EditRow).level;
  if (level + 1 > opts.lastLevel) return { error: 'tooDeep' };
  const at = subtreeEnd(rows, index);
  const row = blankRow(level + 1, opts.today, opts.names, opts.cal);
  return { rows: [...rows.slice(0, at), row, ...rows.slice(at)], focus: row.key };
}

/** Copies the row and everything under it right after it (the copies are new rows). */
export function duplicate(rows: EditRow[], index: number): EditResult {
  const end = subtreeEnd(rows, index);
  const copies = rows.slice(index, end).map((r) => ({ ...r, key: newKey(), id: null }));
  return { rows: [...rows.slice(0, end), ...copies, ...rows.slice(end)], focus: copies[0]?.key };
}

/** Removes the rows and what is under each. */
export function removeRows(rows: EditRow[], indexes: number[]): EditRow[] {
  const gone = new Set<number>();
  for (const i of indexes) for (let j = i; j < subtreeEnd(rows, i); j += 1) gone.add(j);
  return rows.filter((_, k) => !gone.has(k));
}

/** The first and last index of the sibling before `index` (same parent, same level), or null. */
function siblingBefore(rows: EditRow[], index: number): [number, number] | null {
  const level = (rows[index] as EditRow).level;
  for (let j = index - 1; j >= 0; j -= 1) {
    const l = (rows[j] as EditRow).level;
    if (l < level) return null;
    if (l === level) return [j, subtreeEnd(rows, j)];
  }
  return null;
}

/** Swaps the row (with its subtree) with the sibling right before it or right after it. */
export function moveRow(rows: EditRow[], index: number, direction: -1 | 1): EditResult {
  const own: [number, number] = [index, subtreeEnd(rows, index)];
  const other = direction === -1 ? siblingBefore(rows, index) : own[1] < rows.length && (rows[own[1]] as EditRow).level === (rows[index] as EditRow).level ? ([own[1], subtreeEnd(rows, own[1])] as [number, number]) : null;
  if (!other) return { error: direction === -1 ? 'firstInLevel' : 'lastInLevel' };
  const [first, second] = direction === -1 ? [other, own] : [own, other];
  return { rows: [...rows.slice(0, first[0]), ...rows.slice(second[0], second[1]), ...rows.slice(first[0], first[1]), ...rows.slice(second[1])] };
}

/** Swaps two rows of the same level, each with its subtree. */
export function swapRows(rows: EditRow[], indexes: number[]): EditResult {
  if (indexes.length !== 2) return { error: 'selectTwo' };
  const [a, b] = [...indexes].sort((x, y) => x - y) as [number, number];
  if ((rows[a] as EditRow).level !== (rows[b] as EditRow).level) return { error: 'sameLevel' };
  const aEnd = subtreeEnd(rows, a);
  if (aEnd > b) return { error: 'cannotMoveHere' };
  const bEnd = subtreeEnd(rows, b);
  return { rows: [...rows.slice(0, a), ...rows.slice(b, bEnd), ...rows.slice(aEnd, b), ...rows.slice(a, aEnd), ...rows.slice(bEnd)] };
}

const shift = (rows: EditRow[], from: number, to: number, by: 1 | -1): EditRow[] => rows.map((r, k) => (k >= from && k < to ? { ...r, level: r.level + by } : r));

/** One level deeper for the row and what is under it: it becomes a child of the row above, so the row above must be of its level or deeper and nothing may pass the last level. */
export function indentRow(rows: EditRow[], index: number, lastLevel: number): EditResult {
  const row = rows[index] as EditRow;
  if (index === 0 || (rows[index - 1] as EditRow).level < row.level) return { error: 'noParent' };
  const end = subtreeEnd(rows, index);
  const deepest = Math.max(...rows.slice(index, end).map((r) => r.level));
  return deepest + 1 > lastLevel ? { error: 'tooDeep' } : { rows: shift(rows, index, end, 1) };
}

/** One level up for the row and what is under it; a stage cannot go higher. */
export function outdentRow(rows: EditRow[], index: number): EditResult {
  if ((rows[index] as EditRow).level === 0) return { error: 'stageIndent' };
  return { rows: shift(rows, index, subtreeEnd(rows, index), -1) };
}

export function patchRow(rows: EditRow[], key: string, patch: Partial<EditRow>): EditRow[] {
  return rows.map((r) => (r.key === key ? { ...r, ...patch } : r));
}

/** What a save sends: the rows with their key as `ref` (so links can point at rows that have no id yet), and only the links whose predecessor is still in the plan. */
export const toInputs = (rows: EditRow[]): PlanItemInput[] => {
  const keys = new Set(rows.map((r) => r.key));
  return rows.map(({ key, ...item }) => ({ ...item, ref: key, dependencies: item.dependencies.filter((d) => keys.has(d.pred)) }));
};

/** The rows of one bulk change: only rows with nothing under them take it. */
export interface BulkResult {
  rows: EditRow[];
  /** How many rows took the change. */
  count: number;
}

const leafKeys = (rows: EditRow[]): Set<string> => new Set(rows.flatMap((r, i) => (subtreeEnd(rows, i) === i + 1 ? [r.key] : [])));

/** Applies `change` to every selected row that has nothing under it; `count` says how many did (0 means none was a detailed row). */
export function bulkChange(rows: EditRow[], keys: ReadonlySet<string>, change: (row: EditRow) => Partial<EditRow>): BulkResult {
  const leaves = leafKeys(rows);
  let count = 0;
  const next = rows.map((r) => {
    if (!keys.has(r.key) || !leaves.has(r.key)) return r;
    count += 1;
    return { ...r, ...change(r) };
  });
  return { rows: next, count };
}

/** Moves both dates of the selected rows with nothing under them by `days` working days (later when positive, earlier when negative); a row with no dates keeps none. */
export const shiftDates = (rows: EditRow[], keys: ReadonlySet<string>, days: number, cal: WorkCalendar = EVERY_DAY): BulkResult =>
  bulkChange(rows, keys, (r) => ({ start: r.start ? cal.shift(r.start, days) : r.start, end: r.end ? cal.at(cal.after(r.end) - 1 + days) : r.end }));

/** Do the levels still make a plan: the first row a stage and no row more than one level under the row above. */
const validLevels = (rows: EditRow[]): boolean => rows.every((r, i) => (i === 0 ? r.level === 0 : r.level <= (rows[i - 1] as EditRow).level + 1));

/** Drag and drop: the row with its subtree goes before the row at `before` (a position in the list, `rows.length` for the end); refused inside its own subtree or when the levels would break. */
export function moveSubtree(rows: EditRow[], from: number, before: number): EditResult {
  const end = subtreeEnd(rows, from);
  if (before >= from && before <= end) return { error: 'cannotMoveHere' };
  const moving = rows.slice(from, end);
  const rest = [...rows.slice(0, from), ...rows.slice(end)];
  const at = before > from ? before - moving.length : before;
  const next = [...rest.slice(0, at), ...moving, ...rest.slice(at)];
  return validLevels(next) ? { rows: next } : { error: 'cannotMoveHere' };
}
