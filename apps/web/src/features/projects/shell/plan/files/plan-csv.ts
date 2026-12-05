import { formatLink, parseLinks, type PlanRowDto } from '@arweqah-platform/shared';
import { parseCsv, toCsv } from '@/shared/data-exchange/csv';
import { ISO_DAY, type FileProblem, type FileRow } from './plan-file-types';

/** The columns of the «Plan template» CSV, in order. The names are fixed English words so the file reads the same on any machine. */
export const PLAN_CSV_HEADER = ['WBS', 'Level', 'Name', 'Start', 'End', 'Days', 'Progress', 'Assignee', 'Milestone', 'Depends on', 'Actual start', 'Actual end', 'Not earlier than', 'Binding date'] as const;

/** The plan as a CSV (UTF-8 with the byte-order mark Excel needs for Arabic): a row per item, parents with their calculated dates. */
export function planToCsv(rows: PlanRowDto[], personName: (row: PlanRowDto) => string): string {
  return toCsv([...PLAN_CSV_HEADER], rows.map((r) => [r.wbs, r.level, r.name, r.start, r.end, r.days || null, Math.round(r.progress), r.leaf ? personName(r) : '', r.leaf && r.milestone ? 'yes' : '', r.dependencies.map((d) => formatLink(d.predecessorWbs, d.type, d.lag)).join(', '), r.actualStart, r.actualEnd, r.noEarlierThan, r.bindingDate]));
}

/** A small example plan to overwrite: one row of each level, two activities with a link between them, and a milestone. «Depends on» is the WBS of the other row, then the type and lag (`1.1.1.1FS+2`). */
export const planTemplateCsv = (): string => toCsv([...PLAN_CSV_HEADER], [
  ['1', 0, 'Stage 1', '', '', '', 0, '', '', '', '', '', '', ''],
  ['1.1', 1, 'Deliverable 1', '', '', '', 0, '', '', '', '', '', '', ''],
  ['1.1.1', 2, 'General activity 1', '', '', '', 0, '', '', '', '', '', '', ''],
  ['1.1.1.1', 3, 'Detailed activity 1', '2026-12-01', '2026-12-10', 8, 0, '', '', '', '', '', '', ''],
  ['1.1.1.2', 3, 'Detailed activity 2', '2026-12-13', '2026-12-17', 5, 0, '', '', '1.1.1.1', '', '', '', ''],
  ['1.1.1.3', 3, 'Milestone', '2026-12-17', '2026-12-17', 1, 0, '', 'yes', '1.1.1.2', '', '', '', ''],
]);

const day = (v: string | undefined): string | null => (v && ISO_DAY.test(v.trim()) ? v.trim() : null);
const DATE_COLUMNS = ['Start', 'End', 'Actual start', 'Actual end', 'Not earlier than', 'Binding date'] as const;
const isYes = (v: string) => /^(yes|true|1)$/i.test(v);

/** The level of a line: the «Level» cell, or the dots of «WBS»; NaN when neither says. */
const levelOf = (get: (name: string) => string): number => {
  if (get('Level') !== '') return Number(get('Level'));
  return get('WBS') ? get('WBS').split('.').length - 1 : NaN;
};

/** The six date cells of a line, and whether one of them was filled but unreadable. */
function datesOf(get: (name: string) => string) {
  const [start, end, actualStart, actualEnd, noEarlierThan, bindingDate] = DATE_COLUMNS.map((h) => day(get(h)));
  return { dates: { start: start ?? null, end: end ?? null, actualStart: actualStart ?? null, actualEnd: actualEnd ?? null, noEarlierThan: noEarlierThan ?? null, bindingDate: bindingDate ?? null }, bad: DATE_COLUMNS.some((h) => get(h) && !day(get(h))) };
}

/** One CSV line as a row: level, dates, progress, person, milestone, and the text of «Depends on» (read later, when every WBS number is known). */
function readLine(get: (name: string) => string, line: number, index: number): { row: FileRow | null; depends: string; problems: FileProblem[] } {
  const level = levelOf(get);
  const skip = (code: FileProblem['code']) => ({ row: null, depends: '', problems: [{ line, code }] });
  if (!get('Name')) return skip('noName');
  if (!Number.isInteger(level) || level < 0 || level > 3) return skip('badLevel');
  const { dates, bad } = datesOf(get);
  const row: FileRow = { uid: get('WBS') || String(index + 1), line, level, name: get('Name'), progress: Math.max(0, Math.min(100, Math.round(Number(get('Progress')) || 0))), assignee: get('Assignee'), milestone: isYes(get('Milestone')), preds: [], ...dates };
  return { row, depends: get('Depends on'), problems: bad ? [{ line, code: 'badDate' }] : [] };
}

/** Reads a plan CSV: dates as 2026-12-01, «Depends on» as `3FS+2` by WBS number. A row with no name or a bad level is skipped with its line number; a bad date is left empty. */
export function rowsFromCsv(text: string): { rows: FileRow[]; problems: FileProblem[] } {
  const [head = [], ...body] = parseCsv(text).map((r) => r.map((c) => c.trim()));
  const problems: FileProblem[] = [];
  const rows: FileRow[] = [];
  const depends: string[] = [];
  body.forEach((r, i) => {
    if (r.every((c) => !c)) return;
    const read = readLine((name) => r[head.indexOf(name)] ?? '', i + 2, rows.length);
    problems.push(...read.problems);
    if (!read.row) return;
    rows.push(read.row);
    depends.push(read.depends);
  });
  const byWbs = new Map(rows.map((r) => [r.uid, r.uid]));
  rows.forEach((row, i) => {
    if (!depends[i]) return;
    const parsed = parseLinks(depends[i] as string, byWbs);
    if ('bad' in parsed) return void problems.push({ line: row.line, code: 'badLink' });
    row.preds = parsed.links.map((l) => ({ uid: l.pred, type: l.type, lag: l.lag }));
  });
  return { rows, problems };
}
