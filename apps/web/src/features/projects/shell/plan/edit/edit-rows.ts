import type { PlanDto, PlanItemInput } from '@arweqah-platform/shared';
import { toEditRows, type EditRow } from './plan-edit';

/** The rows to start editing from: the published plan, or the saved draft. */
export const toEditRowsFrom = (source: PlanDto | { items: PlanItemInput[] }): EditRow[] =>
  toEditRows('rows' in source ? source.rows.map((r) => ({ id: r.id, level: r.level, name: r.name, start: r.leaf ? r.start : null, end: r.leaf ? r.end : null, progress: r.leaf ? Math.round(r.progress) : 0, assigneeUserId: r.leaf ? (r.assignee?.userId ?? null) : null, milestone: r.milestone, actualStart: r.leaf ? r.actualStart : null, actualEnd: r.leaf ? r.actualEnd : null, noEarlierThan: r.leaf ? r.noEarlierThan : null, bindingDate: r.leaf ? r.bindingDate : null, ref: null, dependencies: r.leaf ? r.dependencies.map((d) => ({ pred: d.predecessorId, type: d.type, lag: d.lag })) : [] })) : source.items);
