import type { PlanDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/core/auth/session';
import { SegmentedControl, Select } from '@/shared/ui';
import { GANTT_SCALES, type GanttScale } from '../gantt/gantt-scale';
import type { GanttEdit } from '../gantt/use-gantt-pointer';
import { EditableTable, type EditableTableProps } from './editable-table';
import { EditSplit, type EditChartOptions } from './edit-split';
import { calcRows } from './plan-schedule-ops';

interface Props {
  table: EditableTableProps;
  plan: PlanDto;
  dataDate: string | null;
  calendar: PlanDto['calendar'];
  edit: GanttEdit;
  /** The person may see the time chart (`plan.view_gantt`). */
  canGantt: boolean;
}

/** The editor's layout is remembered in this browser; it starts as the table alone. */
const LAYOUT_KEY = 'project-plan-edit-layout';

const START_OPTIONS: EditChartOptions = { scale: 'week', colorBy: 'plan', highlight: 'none', showCritical: false, showBaseline: true, chart: 'gantt' };

/** The editable table alone, or beside the time chart where bars are dragged and linked (the person's choice, with the zoom of the chart). */
export function EditBody({ table, plan, dataDate, calendar, edit, canGantt }: Props) {
  const { t } = useTranslation('projects');
  const me = useMe().data?.id ?? '';
  const [chosen, setChosen] = useState<'table' | 'split'>(() => (window.localStorage.getItem(LAYOUT_KEY) === 'split' ? 'split' : 'table'));
  const layout = canGantt ? chosen : 'table';
  const setLayout = (next: 'table' | 'split') => {
    setChosen(next);
    window.localStorage.setItem(LAYOUT_KEY, next);
  };
  const [scale, setScale] = useState<GanttScale>('week');
  const split = layout === 'split';
  return (
    <>
      {canGantt && (
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl label={t('plan.gantt.layoutLabel')} value={layout} onChange={setLayout} choices={[{ id: 'table', label: t('plan.gantt.layout.table') }, { id: 'split', label: t('plan.gantt.layout.split') }]} />
          {split && <Select aria-label={t('plan.gantt.scaleLabel')} value={scale} onChange={(e) => setScale(e.target.value as GanttScale)} className="min-w-28">{GANTT_SCALES.map((s) => <option key={s} value={s}>{t(`plan.gantt.scale.${s}`)}</option>)}</Select>}
        </div>
      )}
      {split
        ? <EditSplit table={<EditableTable {...table} beside />} calc={calcRows(table.rows, table.ctx)} today={plan.today} me={me} dataDate={dataDate} calendar={calendar} options={{ ...START_OPTIONS, scale }} edit={edit} />
        : <EditableTable {...table} />}
    </>
  );
}
