import type { PlanItemInput, PlanRowDto } from '@arweqah-platform/shared';
import { toEditRows, type EditRow } from '../edit/plan-edit';
import type { FileProblem, FileRow } from './plan-file-types';

export interface ImportResult {
  rows: EditRow[];
  problems: FileProblem[];
  /** Rows that matched a row already in the plan (updated, keeping its id). */
  updated: number;
  added: number;
}

/** The path of each existing row: the names from its stage down, joined; a file row is matched to the existing row with the same path, not to the same name alone. */
function pathsOf(rows: PlanRowDto[]): Map<string, string> {
  const stack: string[] = [];
  const out = new Map<string, string>();
  for (const row of rows) {
    stack.length = row.level;
    stack.push(row.name);
    out.set(stack.join('\u0001'), row.id);
  }
  return out;
}

/** The people of the team by name (Arabic or English), lower-cased. */
const peopleByName = (team: { userId: string; nameAr: string; nameEn: string }[]): Map<string, string> =>
  new Map(team.flatMap((m) => [[m.nameAr.trim().toLowerCase(), m.userId], [m.nameEn.trim().toLowerCase(), m.userId]] as [string, string][]));

/** Turns the rows of a file into rows to edit: a row with the same path as one in the plan keeps its id (it is updated), the others are new; people are matched by name, links by the file's own ids. Nothing is saved: the result opens in the editor. */
export function buildEditRows(file: FileRow[], ctx: { existing: PlanRowDto[]; team: { userId: string; nameAr: string; nameEn: string }[]; fileProblems: FileProblem[] }): ImportResult {
  const known = pathsOf(ctx.existing);
  const people = peopleByName(ctx.team);
  const problems = [...ctx.fileProblems];
  const stack: string[] = [];
  const used = new Set<string>();
  const refOf = new Map<string, string>();
  const items: PlanItemInput[] = file.map((row, i) => {
    stack.length = row.level;
    stack.push(row.name);
    const existing = known.get(stack.join('\u0001'));
    const id = existing && !used.has(existing) ? existing : null;
    if (id) used.add(id);
    const ref = id ?? `file-${i}`;
    refOf.set(row.uid, ref);
    const assignee = row.assignee ? people.get(row.assignee.toLowerCase()) : undefined;
    if (row.assignee && !assignee) problems.push({ line: row.line, code: 'unknownPerson' });
    return { id, ref, level: row.level, name: row.name, start: row.start, end: row.end, progress: row.progress, assigneeUserId: assignee ?? null, milestone: row.milestone, actualStart: row.actualStart, actualEnd: row.actualEnd, noEarlierThan: row.noEarlierThan, bindingDate: row.bindingDate, note: '', tone: null, dependencies: [] };
  });
  file.forEach((row, i) => {
    (items[i] as PlanItemInput).dependencies = row.preds.flatMap((p) => (refOf.has(p.uid) && refOf.get(p.uid) !== (items[i] as PlanItemInput).ref ? [{ pred: refOf.get(p.uid) as string, type: p.type, lag: p.lag }] : []));
  });
  return { rows: toEditRows(items), problems, updated: used.size, added: items.length - used.size };
}
