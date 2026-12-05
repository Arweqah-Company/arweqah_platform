import type { PlanDto, PlanItemInput, PlanRowDto } from '@arweqah-platform/shared';
import { toEditRows, type EditRow } from './plan-edit';

const NOT_LEAF = { start: null, end: null, progress: 0, assigneeUserId: null, actualStart: null, actualEnd: null, noEarlierThan: null, bindingDate: null, dependencies: [] };

/** What only a row with nothing under it keeps, as a save would send it. */
const leafPart = (r: PlanRowDto) => ({
  start: r.start, end: r.end, progress: Math.round(r.progress), assigneeUserId: r.assignee?.userId ?? null,
  actualStart: r.actualStart, actualEnd: r.actualEnd, noEarlierThan: r.noEarlierThan, bindingDate: r.bindingDate,
  dependencies: r.dependencies.map((d) => ({ pred: d.predecessorId, type: d.type, lag: d.lag })),
});

/** A published row as the item a save would send. */
const itemOf = (r: PlanRowDto): PlanItemInput => ({ id: r.id, level: r.level, name: r.name, ref: null, milestone: r.milestone, note: r.note, tone: r.tone, ...(r.leaf ? leafPart(r) : NOT_LEAF) });

/** The rows to start editing from: the published plan, or the saved draft. */
export const toEditRowsFrom = (source: PlanDto | { items: PlanItemInput[] }): EditRow[] => toEditRows('rows' in source ? source.rows.map(itemOf) : source.items);
