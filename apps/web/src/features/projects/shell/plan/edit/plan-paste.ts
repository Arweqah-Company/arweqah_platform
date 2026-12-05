import { formatLink, type PlanDateMode, type PlanRowDto } from '@arweqah-platform/shared';
import type { EditRow } from './plan-edit';
import { calcRows, setDuration, type Ctx } from './plan-schedule-ops';

/** The editable columns in the order the table shows them: a paste lands from the cell it was made in to the right, and rows below. */
export const PASTE_COLUMNS = ['name', 'assignee', 'start', 'end', 'days', 'progress', 'deps', 'actualStart', 'actualEnd', 'noEarlierThan', 'bindingDate', 'note'] as const;
export type PasteColumn = (typeof PASTE_COLUMNS)[number];

/** Why one pasted cell was not taken (`plan.paste.<code>`). */
export type PasteRefusal = 'leafOnly' | 'badDate' | 'notWorkday' | 'badNumber' | 'notInTeam' | 'readOnly' | 'autoDates' | 'outside';

export interface PasteEnv {
  ctx: Ctx;
  dateMode: PlanDateMode;
  team: { userId: string; names: string[] }[];
}

export interface PasteResult {
  rows: EditRow[];
  done: number;
  refused: { row: number; column: PasteColumn | null; code: PasteRefusal }[];
}

interface Cell {
  value: string;
  next: number;
  /** The line ends after this cell. */
  last: boolean;
}

/** One cell from `at`: plain up to the next tab or line break, or in quotes (a doubled quote is a quote, tabs and breaks stay inside). */
function readCell(src: string, at: number): Cell {
  let i = at;
  let value = '';
  if (src.charAt(i) === '"') {
    i += 1;
    while (i < src.length && !(src.charAt(i) === '"' && src.charAt(i + 1) !== '"')) {
      if (src.charAt(i) === '"') i += 1;
      value += src.charAt(i);
      i += 1;
    }
    i += 1;
  } else {
    while (i < src.length && src.charAt(i) !== '\t' && src.charAt(i) !== '\n') { value += src.charAt(i); i += 1; }
  }
  return { value, next: i + 1, last: i >= src.length || src.charAt(i) === '\n' };
}

/** Tab-separated text as Excel and Sheets copy it: rows by line, cells by tab, a cell in quotes may hold tabs and line breaks. */
export function parseTsv(text: string): string[][] {
  const src = text.replace(/\r\n?/g, '\n');
  const out: string[][] = [];
  let row: string[] = [];
  for (let at = 0; at < src.length; ) {
    const cell = readCell(src, at);
    row.push(cell.value);
    if (cell.last) { out.push(row); row = []; }
    at = cell.next;
  }
  if (row.length) out.push(row);
  return out;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const WORKING: readonly PasteColumn[] = ['start', 'end', 'bindingDate'];

type Taken = { patch: Partial<EditRow> } | { days: number } | { refuse: PasteRefusal };

const TEXT_LIMITS: Partial<Record<PasteColumn, { field: 'name' | 'note'; max: number }>> = { name: { field: 'name', max: 200 }, note: { field: 'note', max: 300 } };

function takeAssignee(v: string, env: PasteEnv): Taken {
  if (v === '') return { patch: { assigneeUserId: null } };
  const member = env.team.find((m) => m.names.includes(v));
  return member ? { patch: { assigneeUserId: member.userId } } : { refuse: 'notInTeam' };
}

function takeNumber(column: 'progress' | 'days', v: string): Taken {
  const n = parseInt(v, 10);
  if (!/^\d{1,4}[%\u066A]?$/.test(v) || n > (column === 'progress' ? 100 : 9999) || (column === 'days' && n < 1)) return { refuse: 'badNumber' };
  return column === 'days' ? { days: n } : { patch: { progress: n } };
}

function takeDate(column: PasteColumn, v: string, env: PasteEnv): Taken {
  if (env.dateMode === 'auto' && (column === 'start' || column === 'end')) return { refuse: 'autoDates' };
  if (v !== '' && !DATE.test(v)) return { refuse: 'badDate' };
  if (v !== '' && WORKING.includes(column) && !env.ctx.cal.isWorking(v)) return { refuse: 'notWorkday' };
  return { patch: { [column]: v || null } };
}

/** What one pasted text does to one cell, or why it cannot. */
function take(column: PasteColumn, text: string, leaf: boolean, env: PasteEnv): Taken {
  const v = text.trim();
  const free = TEXT_LIMITS[column];
  if (free) return { patch: { [free.field]: v.slice(0, free.max) } };
  if (column === 'deps') return { refuse: 'readOnly' };
  if (!leaf) return { refuse: 'leafOnly' };
  if (column === 'assignee') return takeAssignee(v, env);
  if (column === 'progress' || column === 'days') return takeNumber(column, v);
  return takeDate(column, v, env);
}

/** Pastes a grid of text with its top-left corner on a cell: each cell is checked on its own, taken or refused with its reason, and what is refused leaves the cell as it was. */
export function pasteGrid(rows: EditRow[], at: { row: number; column: PasteColumn }, grid: string[][], env: PasteEnv): PasteResult {
  let next = rows;
  let done = 0;
  const refused: PasteResult['refused'] = [];
  const first = PASTE_COLUMNS.indexOf(at.column);
  grid.forEach((line, dy) => {
    line.forEach((text, dx) => {
      const index = at.row + dy;
      const column = PASTE_COLUMNS[first + dx];
      if (index >= next.length || !column) return void refused.push({ row: index, column: column ?? null, code: 'outside' });
      const leaf = (calcRows(next, env.ctx)[index] as { leaf: boolean }).leaf;
      const taken = take(column, text, leaf, env);
      if ('refuse' in taken) return void refused.push({ row: index, column, code: taken.refuse });
      const key = (next[index] as EditRow).key;
      next = 'days' in taken ? setDuration(next, index, taken.days, env.ctx) : next.map((r) => (r.key === key ? { ...r, ...taken.patch } : r));
      done += 1;
    });
  });
  return { rows: next, done, refused };
}

export const isPasteColumn = (value: string | undefined): value is PasteColumn => PASTE_COLUMNS.includes(value as PasteColumn);

/** A block of cells in the table: rows and columns (indexes into `PASTE_COLUMNS`), both ends included. */
export interface GridRange {
  r0: number;
  r1: number;
  c0: number;
  c1: number;
}

export const rangeCells = (r: GridRange): number => (r.r1 - r.r0 + 1) * (r.c1 - r.c0 + 1);

interface TextOf {
  row: EditRow;
  calc: PlanRowDto;
  person: (userId: string) => string;
}

const leafDate = (field: 'actualStart' | 'actualEnd' | 'noEarlierThan' | 'bindingDate') => ({ row, calc }: TextOf) => (calc.leaf ? (row[field] ?? '') : '');

const TEXT_OF: Record<PasteColumn, (x: TextOf) => string> = {
  name: ({ row }) => row.name,
  assignee: ({ row, calc, person }) => (calc.leaf && row.assigneeUserId ? person(row.assigneeUserId) : ''),
  start: ({ calc }) => calc.start ?? '',
  end: ({ calc }) => calc.end ?? '',
  days: ({ calc }) => (calc.days ? String(calc.days) : ''),
  progress: ({ calc }) => String(Math.round(calc.progress)),
  deps: ({ calc }) => (calc.leaf ? calc.dependencies.map((d) => formatLink(d.predecessorNum, d.type, d.lag)).join(', ') : ''),
  actualStart: leafDate('actualStart'),
  actualEnd: leafDate('actualEnd'),
  noEarlierThan: leafDate('noEarlierThan'),
  bindingDate: leafDate('bindingDate'),
  note: ({ row }) => row.note,
};

/** The text a cell shows, as it is copied (dates as `2026-12-01`, a person by name, links as `3FS+2`; a parent's own dates and days are its calculated ones). */
export const cellText = (column: PasteColumn, x: TextOf): string => TEXT_OF[column](x);

const tsvCell = (v: string) => (/[\t\n"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** The cells of a range as tab-separated text, ready for Excel or Sheets. */
export function copyRange(rows: EditRow[], calc: PlanRowDto[], range: GridRange, personName: (userId: string) => string): string {
  const lines: string[] = [];
  for (let r = range.r0; r <= range.r1; r += 1) {
    const cells: string[] = [];
    for (let c = range.c0; c <= range.c1; c += 1) cells.push(tsvCell(cellText(PASTE_COLUMNS[c] as PasteColumn, { row: rows[r] as EditRow, calc: calc[r] as PlanRowDto, person: personName })));
    lines.push(cells.join('\t'));
  }
  return lines.join('\n');
}

const join = (a: PasteResult, b: PasteResult): PasteResult => ({ rows: b.rows, done: a.done + b.done, refused: [...a.refused, ...b.refused] });

/** Writes text into a range: one value fills every cell of the range (also an empty text, which clears); a grid of values goes in from the range's first cell. */
export function writeRange(rows: EditRow[], range: GridRange, grid: string[][], env: PasteEnv): PasteResult {
  const single = grid.length === 1 && grid[0]?.length === 1;
  if (!(single && rangeCells(range) > 1)) return pasteGrid(rows, { row: range.r0, column: PASTE_COLUMNS[range.c0] as PasteColumn }, grid, env);
  let out: PasteResult = { rows, done: 0, refused: [] };
  for (let r = range.r0; r <= range.r1; r += 1) {
    for (let c = range.c0; c <= range.c1; c += 1) out = join(out, pasteGrid(out.rows, { row: r, column: PASTE_COLUMNS[c] as PasteColumn }, grid, env));
  }
  return out;
}

/** «Fill down»: the first row of the range is copied into the rows below it, column by column. */
export function fillDown(rows: EditRow[], range: GridRange, facts: { calc: PlanRowDto[]; person: (userId: string) => string; env: PasteEnv }): PasteResult {
  const { calc, person, env } = facts;
  let out: PasteResult = { rows, done: 0, refused: [] };
  for (let c = range.c0; c <= range.c1; c += 1) {
    const text = cellText(PASTE_COLUMNS[c] as PasteColumn, { row: rows[range.r0] as EditRow, calc: calc[range.r0] as PlanRowDto, person });
    for (let r = range.r0 + 1; r <= range.r1; r += 1) out = join(out, pasteGrid(out.rows, { row: r, column: PASTE_COLUMNS[c] as PasteColumn }, [[text]], env));
  }
  return out;
}
