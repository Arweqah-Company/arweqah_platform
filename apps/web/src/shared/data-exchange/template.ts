import type { DataValidationSheetOptions } from '@onparallel/write-excel-file-data-validation';
import type { Sheet } from 'write-excel-file/universal';
import { columnLetter, templateHeader } from './cells';
import type { CellValue, ImportColumn, ImportSheet } from './types';

const TEMPLATE_ROWS = 1000;

interface TemplateNames {
  template: string;
  lists: string;
  prompts: Record<NonNullable<ImportColumn['format']>, { title: string; text: string }>;
}

type TemplateSheet = Pick<ImportSheet, 'name' | 'columns' | 'rows'>;

/** A string cell of a workbook is never run as a formula, so what is kept is written as it is (a `'` added to it would come back with the upload). */
const filledRow = (row: CellValue[]) => row.map((value) => (value === null || value === undefined || value === '' ? null : { value: typeof value === 'number' ? value : String(value) }));

/** One data sheet: its headers (required ones starred) and its drop-downs, each fed by a column of the Lists sheet. */
function dataSheet(sheet: TemplateSheet, listColumns: ImportColumn[], names: TemplateNames): Sheet<Blob> & DataValidationSheetOptions {
  const rows = (index: number) => ({ from: { row: 2, column: index + 1 }, to: { row: TEMPLATE_ROWS + 1, column: index + 1 } });
  const validations = sheet.columns.flatMap((c, index) => (c.options?.length ? [{
    cellRange: rows(index),
    validation: { type: 'list' as const, ...(c.open && { errorStyle: 'information' as const }), valuesRange: `'${names.lists}'!$${columnLetter(listColumns.indexOf(c))}$2:$${columnLetter(listColumns.indexOf(c))}$${c.options.length + 1}` },
  }] : []));
  const formats = sheet.columns.flatMap((c, index) => (c.format ? [{ cellRange: rows(index), validation: { type: 'any' as const, inputTitle: names.prompts[c.format].title, input: names.prompts[c.format].text } }] : []));
  return {
    sheet: sheet.name,
    data: [sheet.columns.map((c) => ({ value: templateHeader(c.header, c.required), fontWeight: 'bold' as const })), ...(sheet.rows ?? []).map(filledRow)],
    columns: sheet.columns.map((c) => ({ width: Math.max(16, c.header.length + 6) })),
    dataValidation: [...validations, ...formats],
  };
}

/** The template of a file with several sheets, with one "Lists" sheet that holds every option, one column each. */
export async function buildWorkbookTemplate(sheets: TemplateSheet[], names: TemplateNames): Promise<Blob> {
  const [{ default: writeXlsxFile }, { default: dataValidation }] = await Promise.all([import('write-excel-file/universal'), import('@onparallel/write-excel-file-data-validation')]);
  const listColumns = sheets.flatMap((s) => s.columns).filter((c) => c.options?.length);
  const listHeight = Math.max(1, ...listColumns.map((c) => c.options?.length ?? 0));
  const lists = [
    listColumns.map((c) => ({ value: c.header, fontWeight: 'bold' as const })),
    ...Array.from({ length: listHeight }, (_, row) => listColumns.map((c) => c.options?.[row] ?? null)),
  ];
  const data = sheets.map((s) => dataSheet(s, listColumns, names));
  return writeXlsxFile([...data, { sheet: names.lists, data: listColumns.length ? lists : [['']] }], { features: [dataValidation] }).toBlob();
}

/** The import template of a list: one "Template" sheet and its "Lists" sheet. */
export const buildTemplateBlob = (columns: ImportColumn[], names: TemplateNames): Promise<Blob> => buildWorkbookTemplate([{ name: names.template, columns }], names);
