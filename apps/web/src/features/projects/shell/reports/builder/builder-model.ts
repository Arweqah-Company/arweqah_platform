import { REPORT_OPS_BY_TYPE, reportOutputColumns, type ReportDefinition, type ReportFieldDef, type ReportFilter, type ReportSource } from '@arweqah-platform/shared';

/** A new report on a source: its first four columns, nothing narrowed, no grouping. */
export const emptyDefinition = (source: ReportSource, fields: readonly ReportFieldDef[]): ReportDefinition => ({ source, columns: fields.slice(0, 4).map((f) => f.id), filters: [], groupBy: null, sort: null });

const startValue = (field: ReportFieldDef): ReportFilter['value'] => (field.type === 'choice' ? [] : field.type === 'flag' ? 'yes' : null);

/** A filter on a field with the first operation that suits its kind. */
export const newFilter = (field: ReportFieldDef): ReportFilter => ({ field: field.id, op: REPORT_OPS_BY_TYPE[field.type][0] as ReportFilter['op'], value: startValue(field) });

/** Whether a filter has what it needs to be sent: «empty» and «not empty» need no value, the others one. */
export function filterReady(filter: ReportFilter): boolean {
  if (filter.op === 'empty' || filter.op === 'notEmpty') return true;
  const { value } = filter;
  return Array.isArray(value) ? value.length > 0 : value !== null && value !== '';
}

/** What is sent to the API: the filters still being filled in are left out, and a sort or grouping that no longer fits is dropped. */
export function sendable(def: ReportDefinition): ReportDefinition {
  const filters = def.filters.filter(filterReady);
  const next = { ...def, filters };
  return next.sort && !reportOutputColumns(next).includes(next.sort.field) ? { ...next, sort: null } : next;
}

/** Moves a column one place earlier (`-1`) or later (`1`). */
export function moveColumn(columns: string[], id: string, step: -1 | 1): string[] {
  const from = columns.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= columns.length) return columns;
  const next = [...columns];
  [next[from], next[to]] = [next[to] as string, next[from] as string];
  return next;
}

/** The same report written one way, so the screen can tell whether it changed. */
export const sameDefinition = (a: ReportDefinition, b: ReportDefinition): boolean => JSON.stringify(sendable(a)) === JSON.stringify(sendable(b));
