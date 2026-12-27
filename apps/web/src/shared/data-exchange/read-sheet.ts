import { cellToText, normalizeHeader } from './cells';
import { parseCsv } from './csv';
import { MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, type ImportColumn, type ImportSheet, type SheetRow } from './types';

export type ReadFailure = 'tooLarge' | 'tooManyRows' | 'unreadable' | 'empty' | 'missingColumns';

export class ImportFileError extends Error {
  constructor(
    readonly reason: ReadFailure,
    readonly detail?: string,
  ) {
    super(reason);
  }
}

async function readCells(file: File): Promise<unknown[][]> {
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text());
  const { readSheet } = await import('read-excel-file/universal');
  return (await readSheet(file)) as unknown[][];
}

/** The rows of one table (header row first) keyed by column id; empty rows are dropped, their numbers are kept. */
function toRows(table: unknown[][], columns: ImportColumn[]): SheetRow[] {
  const [headerRow, ...body] = table;
  if (!headerRow || body.length === 0) return [];
  if (body.length > MAX_IMPORT_ROWS) throw new ImportFileError('tooManyRows', String(MAX_IMPORT_ROWS));
  const byHeader = new Map(columns.flatMap((c) => [[normalizeHeader(c.header), c.id] as const, [c.id.toLowerCase(), c.id] as const]));
  const positions = headerRow.map((h) => byHeader.get(normalizeHeader(cellToText(h))) ?? null);
  const missing = columns.filter((c) => c.required && !positions.includes(c.id)).map((c) => c.header);
  if (missing.length) throw new ImportFileError('missingColumns', missing.join(', '));
  return body
    .map((cells, i): SheetRow => ({ rowNumber: i + 2, cells: Object.fromEntries(positions.flatMap((id, col) => (id ? [[id, cellToText(cells[col])] as const] : []))) }))
    .filter((row) => Object.values(row.cells).some((v) => v !== ''));
}

async function readOrRefuse<T>(file: File, read: () => Promise<T>): Promise<T> {
  if (file.size > MAX_IMPORT_BYTES) throw new ImportFileError('tooLarge');
  try {
    return await read();
  } catch {
    throw new ImportFileError('unreadable');
  }
}

/** Rows of an uploaded .xlsx or .csv keyed by column id. Headers match by label or id, ignoring the required star. */
export async function readImportFile(file: File, columns: ImportColumn[]): Promise<SheetRow[]> {
  const table = await readOrRefuse(file, () => readCells(file));
  if (table.length < 2) throw new ImportFileError('empty');
  return toRows(table, columns);
}

/** Rows of every known sheet of an .xlsx workbook, each with its sheet; a sheet that is absent or has no rows gives none. */
export async function readImportSheets(file: File, sheets: ImportSheet[]): Promise<SheetRow[]> {
  const workbook = await readOrRefuse(file, async () => (await import('read-excel-file/universal')).default(file));
  const rows = sheets.flatMap((sheet) => {
    const found = workbook.find((w) => w.sheet === sheet.name);
    return found ? toRows(found.data as unknown[][], sheet.columns).map((row) => ({ ...row, sheet: sheet.name, sheetId: sheet.id })) : [];
  });
  if (rows.length === 0) throw new ImportFileError('empty');
  return rows;
}
