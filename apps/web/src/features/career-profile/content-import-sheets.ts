import { careerKpiSchema, careerLadderStepSchema, careerLearningBadgeSchema, careerLearningUnitSchema, careerPathStepSchema, CAREER_LEVELS, COMPETENCY_VALUES, durationMinutes, LEARNING_LANGUAGES, LEARNING_PRIORITIES } from '@arweqah-platform/shared';
import { z } from 'zod';
import type { RowChecker } from '@/shared/data-exchange/mapping';
import type { ImportColumn } from '@/shared/data-exchange/types';

export type SheetId = 'general' | 'kpis' | 'responsibilities' | 'ladder' | 'steps' | 'levels' | 'competencies' | 'units' | 'badges' | 'required';

export interface SheetSpec {
  id: SheetId;
  columns: Omit<ImportColumn, 'header'>[];
  /** A title has one row in this sheet at most: it holds the fields there is one of. */
  single?: boolean;
  /** The row as the record its schema checks. */
  read: (check: RowChecker) => Record<string, unknown>;
  schema: z.ZodType;
}

const text = (check: RowChecker, id: string, required = false): string => check.text(id, required) ?? '';
const max = (length: number) => z.string().max(length);
const column = (id: string, extra: Omit<ImportColumn, 'header' | 'id'> = {}): Omit<ImportColumn, 'header'> => ({ id, ...extra });
const required = (id: string, extra: Omit<ImportColumn, 'header' | 'id'> = {}) => column(id, { required: true, ...extra });

const GENERAL_LIMITS = { summary: 2000, pathUnit: 200, pathTitle: 200, transitionRule: 600, output: 600, certificates: 600, badgeRule: 1000, ackText: 500 };

/** The fields a title has one of, side by side in one row. */
const general: SheetSpec = {
  id: 'general',
  single: true,
  columns: Object.keys(GENERAL_LIMITS).map((id) => column(id)),
  read: (c) => Object.fromEntries(Object.keys(GENERAL_LIMITS).map((id) => [id, text(c, id)])),
  schema: z.object(Object.fromEntries(Object.entries(GENERAL_LIMITS).map(([id, length]) => [id, max(length)]))),
};

const lists = (yesNo: string[]): SheetSpec[] => [
  { id: 'kpis', columns: [required('text'), column('governing', { options: yesNo })], read: (c) => ({ text: text(c, 'text', true), governing: c.yesNo('governing') ?? false }), schema: careerKpiSchema },
  { id: 'responsibilities', columns: [required('title'), column('task')], read: (c) => ({ title: text(c, 'title', true), task: text(c, 'task') }), schema: z.object({ title: max(200), task: max(400) }) },
  { id: 'ladder', columns: [required('level', { options: [...CAREER_LEVELS] }), required('title'), column('current', { options: yesNo })], read: (c) => ({ level: text(c, 'level', true).toUpperCase(), title: text(c, 'title', true), current: c.yesNo('current') ?? false }), schema: careerLadderStepSchema },
  { id: 'steps', columns: ['n', 'label', 'title', 'meta'].map((id) => required(id)), read: (c) => ({ n: c.number('n') ?? 0, label: text(c, 'label', true), title: text(c, 'title', true), meta: text(c, 'meta', true) }), schema: careerPathStepSchema },
  { id: 'levels', columns: [required('level')], read: (c) => ({ level: text(c, 'level', true) }), schema: z.object({ level: max(40) }) },
  { id: 'competencies', columns: [required('name'), required('column'), column('value', { options: [...COMPETENCY_VALUES], open: true })], read: (c) => ({ name: text(c, 'name', true), column: text(c, 'column', true), value: text(c, 'value') }), schema: z.object({ name: max(120), column: max(40), value: max(40) }) },
];

/** The competency and its level go together; neither is fine. */
function competencyOf(check: RowChecker): { competency?: { name: string; level: string } } {
  const name = text(check, 'competency');
  const level = text(check, 'competencyLevel');
  return name || level ? { competency: { name, level } } : {};
}

/** A unit's duration is read into minutes as the editor does; one nobody understands (zero) is refused by the schema. */
function readUnit(check: RowChecker): Record<string, unknown> {
  const duration = text(check, 'duration', true);
  return { period: text(check, 'period', true), priority: text(check, 'priority', true), title: text(check, 'title', true), provider: text(check, 'provider'), duration, minutes: durationMinutes(duration), language: text(check, 'language', true), link: text(check, 'link'), ...competencyOf(check) };
}

const rest: SheetSpec[] = [
  { id: 'units', columns: [required('period'), required('priority', { options: [...LEARNING_PRIORITIES] }), required('title'), column('competency'), column('competencyLevel', { options: [...COMPETENCY_VALUES], open: true }), column('provider'), required('duration'), required('language', { options: [...LEARNING_LANGUAGES] }), column('link')], read: readUnit, schema: careerLearningUnitSchema.extend({ period: max(80) }) },
  { id: 'badges', columns: [required('name'), required('condition'), required('hours')], read: (c) => ({ name: text(c, 'name', true), condition: text(c, 'condition', true), hours: c.number('hours') ?? 0 }), schema: careerLearningBadgeSchema },
  { id: 'required', columns: [required('when'), column('line'), column('deadline', { format: 'date' })], read: (c) => ({ when: text(c, 'when', true), line: text(c, 'line'), deadline: c.date('deadline') }), schema: z.object({ when: max(160), line: max(400), deadline: z.iso.date().nullable() }) },
];

/** The sheets of the content file, in their order. */
export const contentSheets = (yesNo: string[]): SheetSpec[] => [general, ...lists(yesNo), ...rest];
