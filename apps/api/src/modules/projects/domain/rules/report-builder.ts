import { MAX_REPORT_ROWS, REPORT_COUNT_COLUMN, reportOutputColumns, REPORT_OPS_BY_TYPE, REPORT_SOURCE_FIELDS, type CustomReportResultDto, type DetailCell, type ReportDefinition, type ReportFieldDef, type ReportFieldType, type ReportFilter } from '@arweqah-platform/shared';

export type ReportRow = Record<string, DetailCell>;

const ISO = /^\d{4}-\d{2}-\d{2}/;
const collator = new Intl.Collator('ar');

const fieldsOf = (def: ReportDefinition): ReportFieldDef[] => [...REPORT_SOURCE_FIELDS[def.source]];

const fieldIn = (fields: ReportFieldDef[], id: string): ReportFieldDef | undefined => fields.find((f) => f.id === id);

const isNumber = (v: ReportFilter['value']): boolean => typeof v === 'number' && Number.isFinite(v);

/** Whether a value suits a kind of field, and how the message names what it needs. */
const VALUE_OK: Record<ReportFieldType, (field: ReportFieldDef, value: ReportFilter['value']) => boolean> = {
  choice: (field, v) => Array.isArray(v) && v.length > 0 && v.every((x) => !field.choices || field.choices.includes(x)),
  flag: (_, v) => v === 'yes' || v === 'no',
  date: (_, v) => typeof v === 'string' && ISO.test(v),
  text: (_, v) => typeof v === 'string' && v.trim() !== '',
  number: (_, v) => isNumber(v),
  money: (_, v) => isNumber(v),
  percent: (_, v) => isNumber(v),
};
const NEEDS: Record<ReportFieldType, string> = { choice: 'values from its list', flag: 'yes or no', date: 'a date', text: 'a text', number: 'a number', money: 'a number', percent: 'a number' };

function valueProblem(field: ReportFieldDef, filter: ReportFilter): string | null {
  if (filter.op === 'empty' || filter.op === 'notEmpty') return null;
  return VALUE_OK[field.type](field, filter.value) ? null : `«${field.id}» needs ${NEEDS[field.type]}`;
}

function filterProblem(fields: ReportFieldDef[], filter: ReportFilter): string | null {
  const field = fieldIn(fields, filter.field);
  if (!field) return `Unknown field «${filter.field}»`;
  if (!REPORT_OPS_BY_TYPE[field.type].includes(filter.op)) return `«${filter.op}» does not apply to «${field.id}»`;
  return valueProblem(field, filter);
}

const groupedColumns = reportOutputColumns;

/** Why a definition cannot run, or null when it can: every column, filter, grouping and sort must belong to the source and make sense for its kind. */
export function definitionProblem(def: ReportDefinition): string | null {
  const fields = fieldsOf(def);
  const unknown = def.columns.find((c) => !fieldIn(fields, c));
  if (unknown) return `Unknown column «${unknown}»`;
  if (new Set(def.columns).size !== def.columns.length) return 'A column is chosen twice';
  const bad = def.filters.map((f) => filterProblem(fields, f)).find((p) => p !== null);
  if (bad) return bad;
  if (def.groupBy && !fieldIn(fields, def.groupBy)?.groupable) return `«${def.groupBy}» cannot group a report`;
  if (def.sort && !groupedColumns(def).includes(def.sort.field)) return `Sort by a column the report shows («${def.sort.field}»)`;
  return null;
}

const asText = (cell: DetailCell): string => String(cell ?? '').trim().toLowerCase();
const empty = (cell: DetailCell): boolean => cell === null || String(cell).trim() === '';

type Comparable = string | number;
/** How a cell and a filter value of each kind are made comparable. */
const COERCE: Record<ReportFieldType, (v: unknown) => Comparable> = { text: (v) => asText(v as DetailCell), flag: String, date: (v) => String(v).slice(0, 10), number: Number, money: Number, percent: Number, choice: String };
const COMPARE: Record<string, (a: Comparable, b: Comparable) => boolean> = { contains: (a, b) => String(a).includes(String(b)), neq: (a, b) => a !== b, gte: (a, b) => a >= b, lte: (a, b) => a <= b, eq: (a, b) => a === b };

function compare(field: ReportFieldDef, cell: DetailCell, filter: ReportFilter): boolean {
  if (field.type === 'choice') return Array.isArray(filter.value) && filter.value.includes(String(cell));
  if (empty(cell)) return false;
  const coerce = COERCE[field.type];
  const test = COMPARE[filter.op] ?? ((a: Comparable, b: Comparable) => a === b);
  return test(coerce(cell), coerce(filter.value));
}

function matches(fields: ReportFieldDef[], row: ReportRow, filter: ReportFilter): boolean {
  const field = fieldIn(fields, filter.field);
  if (!field) return false;
  const cell = row[filter.field] ?? null;
  if (filter.op === 'empty') return empty(cell);
  if (filter.op === 'notEmpty') return !empty(cell);
  if (filter.op === 'neq' && empty(cell)) return true;
  return compare(field, cell, filter);
}

function sorted(rows: ReportRow[], sort: ReportDefinition['sort']): ReportRow[] {
  if (!sort) return rows;
  const sign = sort.dir === 'asc' ? 1 : -1;
  const order = (a: DetailCell, b: DetailCell): number => (typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b)));
  return [...rows].sort((a, b) => {
    const x = a[sort.field] ?? null;
    const y = b[sort.field] ?? null;
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return sign * order(x, y);
  });
}

const total = (values: DetailCell[]): number | null => {
  const numbers = values.filter((v): v is number => typeof v === 'number');
  return numbers.length === 0 ? null : numbers.reduce((a, v) => a + v, 0);
};

const average = (values: DetailCell[]): number | null => {
  const sum = total(values);
  const count = values.filter((v) => typeof v === 'number').length;
  return sum === null ? null : Math.round(sum / count);
};

const roll = (fields: ReportFieldDef[], id: string, values: DetailCell[]): number | null => (fieldIn(fields, id)?.type === 'percent' ? average(values) : total(values));

function grouped(fields: ReportFieldDef[], rows: ReportRow[], def: ReportDefinition): { rows: ReportRow[]; totals: ReportRow } {
  const by = def.groupBy as string;
  const buckets = new Map<string, ReportRow[]>();
  for (const row of rows) buckets.set(String(row[by] ?? ''), [...(buckets.get(String(row[by] ?? '')) ?? []), row]);
  const columns = groupedColumns(def).slice(2);
  const out = [...buckets.entries()].map(([key, members]) => ({ [by]: key === '' ? null : key, [REPORT_COUNT_COLUMN]: members.length, ...Object.fromEntries(columns.map((c) => [c, roll(fields, c, members.map((m) => m[c] ?? null))])) }) as ReportRow);
  const totals: ReportRow = { [by]: null, [REPORT_COUNT_COLUMN]: rows.length, ...Object.fromEntries(columns.map((c) => [c, roll(fields, c, rows.map((m) => m[c] ?? null))])) };
  return { rows: sorted(out.sort((a, b) => collator.compare(String(a[by] ?? ''), String(b[by] ?? ''))), def.sort), totals };
}

function plainTotals(fields: ReportFieldDef[], rows: ReportRow[], columns: string[]): ReportRow | null {
  const money = columns.filter((c) => fieldIn(fields, c)?.type === 'money');
  if (money.length === 0) return null;
  return Object.fromEntries(columns.map((c) => [c, money.includes(c) ? total(rows.map((r) => r[c] ?? null)) : null]));
}

/** Runs a valid definition over the rows of its source: filters, then either one row per group or the chosen columns, sorted, cut at the most rows a report returns. */
export function runDefinition(source: ReportRow[], def: ReportDefinition): CustomReportResultDto {
  const fields = fieldsOf(def);
  const rows = source.filter((row) => def.filters.every((f) => matches(fields, row, f)));
  const made = def.groupBy ? grouped(fields, rows, def) : { rows: sorted(rows, def.sort).map((r) => Object.fromEntries(def.columns.map((c) => [c, r[c] ?? null])) as ReportRow), totals: plainTotals(fields, rows, def.columns) };
  return { source: def.source, columns: groupedColumns(def), rows: made.rows.slice(0, MAX_REPORT_ROWS), totals: made.totals, matched: rows.length, truncated: made.rows.length > MAX_REPORT_ROWS };
}
