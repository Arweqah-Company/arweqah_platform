import type { SheetId } from './content-import-sheets';

type Row = Record<string, unknown>;
/** The checked records of one title, by sheet. */
export type TitleRecords = Partial<Record<SheetId, Row[]>>;

/** Rows that share a key become one group, in the order the keys first appear. */
function groupBy(rows: Row[], key: (row: Row) => string): Row[][] {
  const groups = new Map<string, Row[]>();
  for (const row of rows) groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
  return [...groups.values()];
}

const filled = (rows: Row[], id: string): string[] => rows.map((r) => r[id] as string).filter(Boolean);

function competencyParts(levels: Row[], rows: Row[]): Row {
  const columns = [...new Set(levels.map((r) => r.level as string))];
  const competencies = groupBy(rows, (r) => r.name as string).map((group) => ({ name: group[0]?.name, values: columns.map((c) => group.find((r) => r.column === c)?.value ?? '') }));
  return { competencyColumns: columns, competencies };
}

/** One list of the content per sheet that has rows. */
const LISTS: Partial<Record<SheetId, (rows: Row[], records: TitleRecords) => Row>> = {
  kpis: (kpis) => ({ kpis }),
  responsibilities: (rows) => ({ responsibilities: groupBy(rows, (r) => r.title as string).map((group) => ({ title: group[0]?.title, tasks: filled(group, 'task') })) }),
  ladder: (ladder) => ({ ladder }),
  steps: (steps) => ({ steps }),
  competencies: (rows, records) => competencyParts(records.levels ?? [], rows),
  required: (rows) => ({ required: groupBy(rows, (r) => `${r.when as string}\u0000${r.deadline as string}`).map((group) => ({ when: group[0]?.when, lines: filled(group, 'line'), deadline: group[0]?.deadline ?? null })) }),
};

function learningPart({ units, badges, general }: TitleRecords): Row | undefined {
  const rule = general?.[0]?.badgeRule as string | undefined;
  const periods = units && groupBy(units, (r) => r.period as string).map((group) => ({ name: group[0]?.period, units: group.map(({ period: _period, ...unit }) => unit) }));
  const learning = { ...(periods && { periods }), ...(badges && { badges }), ...(rule && { rule }) };
  return Object.keys(learning).length ? learning : undefined;
}

/** What a title's rows say: only the lists that have rows and the single fields that are filled. */
export function buildContent(records: TitleRecords): Row {
  // the badge rule belongs to the learning plan (`learningPart`)
  const fields = Object.fromEntries(Object.entries(records.general?.[0] ?? {}).filter(([id, value]) => value && id !== 'badgeRule'));
  const lists = Object.entries(records).map(([sheet, rows]) => LISTS[sheet as SheetId]?.(rows, records) ?? {});
  const learning = learningPart(records);
  return Object.assign(fields, ...lists, learning && { learning }) as Row;
}
