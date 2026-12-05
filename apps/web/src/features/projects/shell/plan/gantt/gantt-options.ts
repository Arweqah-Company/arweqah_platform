import type { PlanRowDto } from '@arweqah-platform/shared';
import { TONE_STYLE } from '../plan-tones';

export const GANTT_COLOR_BY = ['plan', 'status', 'assignee', 'stage'] as const;
export type GanttColorBy = (typeof GANTT_COLOR_BY)[number];

export const GANTT_HIGHLIGHT = ['none', 'late', 'mine', 'week', 'float'] as const;
export type GanttHighlight = (typeof GANTT_HIGHLIGHT)[number];

/** How deep the plan is shown: stages only, down to deliverables, down to general activities, or all. */
export const SHOW_UNTIL = ['stage', 'deliverable', 'general', 'all'] as const;
export type ShowUntil = (typeof SHOW_UNTIL)[number];
export const SHOW_UNTIL_LEVEL: Record<ShowUntil, number> = { stage: 0, deliverable: 1, general: 2, all: 3 };

/** The chart's three views: the plain Gantt, the plan tracked against its baseline, and the float of each activity. */
export const GANTT_CHART_VIEWS = ['gantt', 'track', 'slack'] as const;
export type GanttChartView = (typeof GANTT_CHART_VIEWS)[number];

export type PlanLayout = 'table' | 'split' | 'gantt';

const PALETTE = ['fill-petrol-800', 'fill-green-400', 'fill-orange-500', 'fill-beige-700', 'fill-ink-800'] as const;
const STATUS_FILL = { not_started: 'fill-neutral-500', in_progress: 'fill-petrol-800', done: 'fill-green-400', late: 'fill-orange-500' } as const;

/** The fill class of a bar: by the colour given to the row (plan colours; a row with none shows its status), by status, by person in charge or by stage (each person or stage takes the next colour of the palette). */
export function barFill(row: PlanRowDto, by: GanttColorBy, keys: { assignees: string[]; stage: number }): string {
  if (by === 'plan' && row.tone) return TONE_STYLE[row.tone].fill;
  if (by === 'assignee') return PALETTE[Math.max(0, keys.assignees.indexOf(row.assignee?.userId ?? '')) % PALETTE.length] as string;
  if (by === 'stage') return PALETTE[keys.stage % PALETTE.length] as string;
  return STATUS_FILL[row.status ?? 'not_started'];
}

/** Does the row stay at full strength under the chosen highlight (the others fade)? */
export function isHighlighted(row: PlanRowDto, mode: GanttHighlight, ctx: { me: string; today: string; weekEnd: string; float: number | null }): boolean {
  if (mode === 'none') return true;
  if (mode === 'late') return row.status === 'late';
  if (mode === 'mine') return row.assignee?.userId === ctx.me;
  if (mode === 'week') return !!row.end && row.end >= ctx.today && row.end <= ctx.weekEnd && row.status !== 'done';
  return ctx.float !== null && ctx.float <= 2;
}
