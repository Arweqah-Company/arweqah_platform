import { useTranslation } from 'react-i18next';
import type { PlanCalendarDto, PlanRowDto } from '@arweqah-platform/shared';
import { useMemo, useRef, type ReactNode } from 'react';
import { GanttChart } from '../gantt/gantt-chart';
import type { GanttChartView, GanttColorBy, GanttHighlight } from '../gantt/gantt-options';
import { buildTimeline, type GanttScale } from '../gantt/gantt-scale';
import { useFreeWidth } from '../gantt/use-free-width';
import { criticalFacts } from '../gantt/plan-gantt';
import type { GanttEdit } from '../gantt/use-gantt-pointer';

/** The height of a row of the editor, and so of the chart beside it. */
export const EDIT_ROW_H = 58;

export interface EditChartOptions {
  scale: GanttScale;
  colorBy: GanttColorBy;
  highlight: GanttHighlight;
  showCritical: boolean;
  showBaseline: boolean;
  chart: GanttChartView;
}

interface Props {
  /** The editable table. */
  table: ReactNode;
  /** The working rows as the tree shows them (numbers, parents' totals), keyed like the working rows. */
  calc: PlanRowDto[];
  today: string;
  me: string;
  dataDate: string | null;
  calendar: PlanCalendarDto;
  options: EditChartOptions;
  edit: GanttEdit;
}

/** The editor and the time chart side by side, each in its own scroll box with the vertical scroll shared, so a bar sits on its row. */
export function EditSplit({ table, calc, today, me, dataDate, calendar, options, edit }: Props) {
  const { t } = useTranslation('projects');
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const facts = useMemo(() => criticalFacts(calc, calendar), [calc, calendar]);
  const dated = calc.filter((r) => r.start && r.end);
  const first = dated.map((r) => r.start as string).sort()[0] ?? today;
  const last = dated.map((r) => r.end as string).sort().at(-1) ?? today;
  const free = useFreeWidth(right, null);
  const timeline = useMemo(() => buildTimeline(first < today ? first : today, last > today ? last : today, options.scale, { calendar, minWidth: free }), [first, last, today, options.scale, calendar, free]);
  const sync = (from: HTMLDivElement | null, to: HTMLDivElement | null) => {
    if (from && to && to.scrollTop !== from.scrollTop) to.scrollTop = from.scrollTop;
  };
  return (
    <div className="flex overflow-hidden rounded-3xl border border-neutral-200 bg-white">
      <div ref={left} onScroll={() => sync(left.current, right.current)} className="max-h-[70vh] w-3/5 min-w-0 overflow-auto">{table}</div>
      <div ref={right} onScroll={() => sync(right.current, left.current)} dir="ltr" role="region" tabIndex={0} aria-label={t('plan.gantt.label')} className="max-h-[70vh] min-w-0 flex-1 overflow-auto border-s border-neutral-200">
        <GanttChart rows={calc} timeline={timeline} today={today} me={me} colorBy={options.colorBy} highlight={options.highlight} showCritical={options.showCritical} showBaseline={options.showBaseline} chart={options.chart} dataDate={dataDate} floats={facts.floats} criticalParents={facts.parents} rowH={EDIT_ROW_H} edit={edit} />
      </div>
    </div>
  );
}
