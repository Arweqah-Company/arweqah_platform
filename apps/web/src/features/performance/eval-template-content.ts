import { evalFileContentSchema, FISCAL_KINDS, FISCAL_MONTH_NAMES, type EvalFileContent } from '@arweqah-platform/shared';
import type { TFunction } from 'i18next';
import type { z } from 'zod';
import { RowChecker, zodMessages } from '@/shared/data-exchange/mapping';
import type { ImportSheet, SheetRow } from '@/shared/data-exchange/types';
import type { EvalSheetId } from './eval-template-sheets';

type Stage = EvalFileContent['stages'][number];
type Band = NonNullable<EvalFileContent['scale']>['bands'][number];
type Card = NonNullable<EvalFileContent['fiscal']>;
type Record_ = Record<string, unknown>;

export interface TemplateReading {
  content: EvalFileContent;
  /** One sentence per wrong cell, with its sheet and row; nothing is saved while there is one. */
  errors: string[];
}

const stageSchema = evalFileContentSchema.shape.stages.element;
const scaleBand = evalFileContentSchema.shape.scale.unwrap().shape.bands.element;
const cardShape = evalFileContentSchema.shape.fiscal.unwrap().shape;

/** How a row of each sheet is read, and the part of the content's schema that checks it. */
const READERS: Record<EvalSheetId, { read: (c: RowChecker) => Record_; schema: z.ZodType }> = {
  stages: {
    read: (c) => ({ name: c.text('name', true) ?? '', resultsWeight: c.number('resultsWeight') ?? 0, behaviourWeight: c.number('behaviourWeight') ?? 0, ruleText: c.text('ruleText') ?? '', resultsNote: c.text('resultsNote') ?? '' }),
    schema: stageSchema.pick({ name: true, resultsWeight: true, behaviourWeight: true, ruleText: true, resultsNote: true }),
  },
  extra: { read: (c) => ({ name: c.text('name', true) ?? '', points: requiredNumber(c, 'points') }), schema: stageSchema.shape.extra.element },
  criteria: { read: (c) => ({ name: c.text('name', true) ?? '', share: requiredNumber(c, 'share') }), schema: stageSchema.shape.criteria.element },
  behaviours: { read: (c) => ({ code: c.text('code', true) ?? '', name: c.text('name', true) ?? '', question: c.text('question') ?? '' }), schema: stageSchema.shape.behaviours.element },
  scale: { read: (c) => ({ name: c.text('name', true) ?? '', from: c.number('from'), to: c.number('to'), description: c.text('description') ?? '' }), schema: scaleBand },
  months: { read: (c) => ({ month: c.choice('month', asChoices(FISCAL_MONTH_NAMES), true), kind: c.choice('kind', asChoices(FISCAL_KINDS), true) }), schema: cardShape.months.element },
  notes: { read: (c) => ({ month: c.text('month', true) ?? '', text: c.text('text', true) ?? '' }), schema: cardShape.notes.element },
};

/** A required number: an empty cell is an error, a written zero is a value. */
function requiredNumber(check: RowChecker, id: string): number {
  check.text(id, true);
  return check.number(id) ?? 0;
}

function asChoices(values: readonly string[]) {
  return values.map((v) => ({ id: v, labels: [v] }));
}

interface Parsed {
  sheet: EvalSheetId;
  stage: number;
  value: Record_;
  where: (message: string) => string;
}

/** A row of the skeleton that nobody filled: a stage with a number and a name only, a month without its kind. */
const untouched = (row: SheetRow, rows: SheetRow[]): boolean => {
  const { cells, sheetId } = row;
  if (sheetId === 'months') return !cells.kind;
  if (sheetId !== 'stages') return false;
  const used = rows.some((r) => r.sheetId !== 'stages' && r.cells.stage === cells.stage);
  return !used && ![cells.resultsWeight, cells.behaviourWeight, cells.ruleText, cells.resultsNote].some(Boolean);
};

function parseRow(row: SheetRow, sheets: ImportSheet[], t: TFunction): { parsed: Parsed; errors: string[] } {
  const sheet = row.sheetId as EvalSheetId;
  const headers = Object.fromEntries((sheets.find((s) => s.id === sheet)?.columns ?? []).map((c) => [c.id, c.header]));
  const check = new RowChecker(t, row.cells, headers);
  const where = (message: string) => t('performance:file.template.rowError', { sheet: row.sheet, row: row.rowNumber, message });
  const stage = 'stage' in headers ? (check.number('stage') ?? 0) : 0;
  const value = READERS[sheet].read(check);
  const result = check.errors.length ? null : READERS[sheet].schema.safeParse(value);
  const errors = [...check.errors, ...(result && !result.success ? zodMessages(result.error, headers, t) : [])];
  return { parsed: { sheet, stage, value, where }, errors: errors.map(where) };
}

const of = <T>(rows: Parsed[], sheet: EvalSheetId, stage?: number): T[] => rows.filter((r) => r.sheet === sheet && (stage === undefined || r.stage === stage)).map((r) => r.value as T);

function contentOf(rows: Parsed[]): EvalFileContent {
  const stages = rows.filter((r) => r.sheet === 'stages').map((r): Stage => ({ ...(r.value as Omit<Stage, 'stage' | 'extra' | 'criteria' | 'behaviours'>), stage: r.stage, extra: of(rows, 'extra', r.stage), criteria: of(rows, 'criteria', r.stage), behaviours: of(rows, 'behaviours', r.stage) }));
  const bands = of<Band>(rows, 'scale');
  const months = of<Card['months'][number]>(rows, 'months');
  return { stages, scale: bands.length ? { bands } : null, fiscal: months.length ? { months, notes: of(rows, 'notes') } : null };
}

/** An item of a stage that the stages sheet does not list would be lost in silence, so it is an error. */
function orphans(rows: Parsed[], t: TFunction): string[] {
  const listed = new Set(rows.filter((r) => r.sheet === 'stages').map((r) => r.stage));
  return rows.filter((r) => ['extra', 'criteria', 'behaviours'].includes(r.sheet) && !listed.has(r.stage)).map((r) => r.where(t('performance:file.template.noStage', { stage: r.stage })));
}

/** Notes go with the card: without a month row there is no card to hold them. */
function strayNotes(rows: Parsed[], t: TFunction): string[] {
  if (rows.some((r) => r.sheet === 'months')) return [];
  return rows.filter((r) => r.sheet === 'notes').map((r) => r.where(t('performance:file.template.noMonths')));
}

/** The content of a filled template, and what is wrong with its cells. The content is checked as a whole by the same rules as a file. */
export function readTemplate(rows: SheetRow[], sheets: ImportSheet[], t: TFunction): TemplateReading {
  const read = rows.filter((row) => !untouched(row, rows)).map((row) => parseRow(row, sheets, t));
  const parsed = read.map((r) => r.parsed);
  const content = contentOf(parsed);
  const errors = [...read.flatMap((r) => r.errors), ...orphans(parsed, t), ...strayNotes(parsed, t)];
  if (!errors.length) {
    const whole = evalFileContentSchema.safeParse(content);
    if (!whole.success) errors.push(...whole.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
  }
  return { content, errors };
}
