import { type Float, type PlanRowDto } from '@arweqah-platform/shared';
import type { TFunction } from 'i18next';
import type { DragBlock } from './gantt-drag';

interface TipFacts {
  rows: PlanRowDto[];
  float: Float | undefined;
  /** Why this bar cannot move, if it cannot. */
  frozen: DragBlock | null;
}

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;

/** The lines about what a row waits for and what waits for it. */
function linkLines(row: PlanRowDto, rows: PlanRowDto[], t: TFunction): string[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const join = (names: string[]) => names.join(t('plan.gantt.tip.sep'));
  const preds = row.dependencies.map((d) => `${byId.get(d.predecessorId)?.name ?? d.predecessorNum} (${d.type}${d.lag ? signed(d.lag) : ''})`);
  const next = rows.filter((r) => r.dependencies.some((d) => d.predecessorId === row.id));
  const more = next.length > 3 ? ` +${next.length - 3}` : '';
  return [
    ...(preds.length ? [t('plan.gantt.tip.preds', { list: join(preds) })] : []),
    ...(next.length ? [t('plan.gantt.tip.succs', { list: `${join(next.slice(0, 3).map((r) => r.name))}${more}` })] : []),
  ];
}

/** The lines about time: float and the deviation from the baseline. */
function timeLines(row: PlanRowDto, float: Float | undefined, t: TFunction): string[] {
  const open = row.progress < 100 && !row.actualEnd;
  return [
    ...(float && open ? [t('plan.gantt.tip.float', { n: `${float.float < 0 ? '−' : ''}${Math.abs(float.float)}`, days: t('plan.band.workDays', { count: Math.abs(float.float) }) })] : []),
    ...(row.deviation !== null && row.baselineEnd ? [t('plan.gantt.tip.deviation', { n: signed(row.deviation), end: row.baselineEnd })] : []),
  ];
}

/** The lines of a bar's hover text: name, dates and progress, float, deviation from the baseline, what it waits for and what waits for it, the binding date, and why it does not move. The first line is the title. */
export function barTip(row: PlanRowDto, facts: TipFacts, t: TFunction): string {
  const head = `${row.milestone ? `${t('plan.milestone')}: ` : ''}${row.name}`;
  return [
    head,
    `${row.start} → ${row.end} · ${t('plan.band.workDays', { count: row.days })} · ${Math.round(row.progress)}%`,
    ...timeLines(row, facts.float, t),
    ...linkLines(row, facts.rows, t),
    ...(row.bindingDate ? [t('plan.gantt.tip.binding', { day: row.bindingDate })] : []),
    ...(facts.frozen ? [t('plan.gantt.tip.frozen', { why: t(`plan.gantt.drag.${facts.frozen}`) })] : []),
  ].join('\n');
}
