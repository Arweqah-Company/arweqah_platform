import { careerImportContentSchema, type CareerImportContent } from '@arweqah-platform/shared';
import type { TFunction } from 'i18next';
import { RowChecker, zodMessages } from '@/shared/data-exchange/mapping';
import type { SheetRow } from '@/shared/data-exchange/types';
import { buildContent, type TitleRecords } from './content-import-patch';
import type { SheetId, SheetSpec } from './content-import-sheets';

/** The column every sheet starts with. */
export const CODE = 'titleCode';

export interface CheckedRow {
  sheet?: string;
  rowNumber: number;
  errors: string[];
}

export interface TitleRows {
  titleCode: string;
  rows: CheckedRow[];
  /** Present only when every row of the title is right: a part of a list would wipe the rest of it. */
  content?: CareerImportContent;
  /** The sheets the title has rows in. */
  filled: SheetId[];
}

interface Context {
  specs: SheetSpec[];
  headers: Record<string, Record<string, string>>;
  t: TFunction;
  tc: TFunction;
}

interface Read {
  titleCode: string;
  spec: SheetSpec;
  checked: CheckedRow;
  record: Record<string, unknown>;
}

function readRow(row: SheetRow, spec: SheetSpec, ctx: Context): Read {
  const headers = ctx.headers[spec.id] ?? {};
  const check = new RowChecker(ctx.tc, row.cells, headers);
  const titleCode = (check.text(CODE, true) ?? '').toUpperCase();
  const record = spec.read(check);
  const parsed = check.errors.length ? null : spec.schema.safeParse(record);
  const errors = [...check.errors, ...(parsed && !parsed.success ? zodMessages(parsed.error, headers, ctx.tc) : [])];
  return { titleCode, spec, record, checked: { sheet: row.sheet, rowNumber: row.rowNumber, errors } };
}

/** The records of a title by sheet; a second row in a one-row sheet is an error. */
function collect(reads: Read[], t: TFunction): TitleRecords {
  const records: TitleRecords = {};
  for (const { spec, record, checked } of reads) {
    const list = (records[spec.id] ??= []);
    if (spec.single && list.length) checked.errors.push(t('contentImport.oneRow'));
    list.push(record);
  }
  return records;
}

/** The levels and the competencies go together (the values are placed by level): both sheets, and only listed levels. */
function checkCompetencies(records: TitleRecords, reads: Read[], t: TFunction): void {
  const listed = new Set((records.levels ?? []).map((r) => r.level));
  const filled = !!records.competencies?.length;
  const cells = new Set<string>();
  for (const { spec, record, checked } of reads) {
    if (spec.id === 'levels' && !filled) checked.errors.push(t('contentImport.needsCompetencies'));
    if (spec.id !== 'competencies') continue;
    const cell = `${record.name as string}\u0000${record.column as string}`;
    if (cells.has(cell)) checked.errors.push(t('contentImport.duplicateCompetency'));
    cells.add(cell);
    if (!listed.size) checked.errors.push(t('contentImport.needsLevels'));
    else if (!listed.has(record.column)) checked.errors.push(t('contentImport.unknownLevel'));
  }
}

/** A title is all or nothing: one wrong row, or a list over its limits, refuses every row of it. */
function toTitle(titleCode: string, reads: Read[], t: TFunction): TitleRows {
  const rows = reads.map((r) => r.checked);
  const records = collect(reads, t);
  checkCompetencies(records, reads, t);
  const filled = Object.keys(records) as SheetId[];
  if (rows.every((r) => r.errors.length === 0)) {
    const parsed = careerImportContentSchema.safeParse(buildContent(records));
    if (parsed.success) return { titleCode, rows, filled, content: parsed.data };
    rows[0]?.errors.push(t('contentImport.overLimit', { field: parsed.error.issues[0]?.path.join('.') ?? '' }));
  }
  for (const row of rows) if (row.errors.length === 0) row.errors.push(t('contentImport.otherRow'));
  return { titleCode, rows, filled };
}

/** The rows of every sheet, checked and gathered by title. */
export function toTitles(rows: SheetRow[], ctx: Context): TitleRows[] {
  const byTitle = new Map<string, Read[]>();
  for (const row of rows) {
    const spec = ctx.specs.find((s) => s.id === row.sheetId);
    if (!spec) continue;
    const read = readRow(row, spec, ctx);
    byTitle.set(read.titleCode, [...(byTitle.get(read.titleCode) ?? []), read]);
  }
  return [...byTitle.entries()].map(([titleCode, reads]) => toTitle(titleCode, reads, ctx.t));
}
