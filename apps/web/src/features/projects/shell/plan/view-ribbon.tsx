import { ChevronsDownUp, ChevronsUpDown, Columns3, Download, Flame, Layers, LocateFixed, Upload } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Ribbon, RibbonButton, Select, SegmentedControl } from '@/shared/ui';
import type { RibbonGroup, RibbonTab } from '@/shared/ui/ribbon';
import { GANTT_CHART_VIEWS, GANTT_COLOR_BY, GANTT_HIGHLIGHT, SHOW_UNTIL, type GanttChartView, type GanttColorBy, type GanttHighlight, type PlanLayout, type ShowUntil } from './gantt/gantt-options';
import { GANTT_SCALES, type GanttScale } from './gantt/gantt-scale';

export interface ViewState {
  layout: PlanLayout;
  scale: GanttScale;
  showCritical: boolean;
  showBaseline: boolean;
  colorBy: GanttColorBy;
  highlight: GanttHighlight;
  showUntil: ShowUntil;
  chart: GanttChartView;
}

export interface ViewRibbonProps {
  state: ViewState;
  onChange: (patch: Partial<ViewState>) => void;
  can: { gantt: boolean; columns: boolean; import: boolean; export: boolean };
  /** The baseline cycle buttons (the «Data and baseline» tab), or null when the person may not see them. */
  baseline: ReactNode | null;
  actions: { today: () => void; expand: () => void; collapse: () => void; columns: () => void; import: () => void; export: () => void };
}

/** A drop-down of the allowed values, each named by `<prefix>.<id>`. */
function Choice<T extends string>({ label, value, ids, prefix, onPick }: { label: string; value: T; ids: readonly T[]; prefix: string; onPick: (v: T) => void }) {
  const { t } = useTranslation('projects');
  return (
    <Select aria-label={label} title={label} value={value} onChange={(e) => onPick(e.target.value as T)} className="min-w-28">
      {ids.map((id) => <option key={id} value={id}>{t(`${prefix}.${id}`)}</option>)}
    </Select>
  );
}

type Props = Pick<ViewRibbonProps, 'state' | 'onChange' | 'can' | 'actions'>;

/** «View»: table / table and Gantt / Gantt, the zoom and «Today» for the chart, expand and collapse. */
function ShowGroup({ state, onChange, can, actions }: Props) {
  const { t } = useTranslation('projects');
  const layouts = (can.gantt ? (['table', 'split', 'gantt'] as const) : (['table'] as const)).map((id) => ({ id, label: t(`plan.gantt.layout.${id}`) }));
  const chart = state.layout !== 'table';
  return (
    <div className="flex flex-wrap items-center gap-2">
      {can.gantt && <SegmentedControl label={t('plan.gantt.layoutLabel')} value={state.layout} onChange={(layout) => onChange({ layout })} choices={layouts} />}
      {chart && <Choice label={t('plan.gantt.scaleLabel')} value={state.scale} ids={GANTT_SCALES} prefix="plan.gantt.scale" onPick={(scale) => onChange({ scale })} />}
      {chart && <RibbonButton icon={LocateFixed} label={t('plan.gantt.today')} tip={t('plan.gantt.todayTip')} onClick={actions.today} />}
      <RibbonButton icon={ChevronsUpDown} label={t('plan.expandAll')} onClick={actions.expand} />
      <RibbonButton icon={ChevronsDownUp} label={t('plan.collapseAll')} onClick={actions.collapse} />
    </div>
  );
}

/** «Analysis»: critical path and baseline switches, colour by, highlight and show until. */
function AnalysisGroup({ state, onChange }: Pick<Props, 'state' | 'onChange'>) {
  const { t } = useTranslation('projects');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Choice label={t('plan.gantt.chartLabel')} value={state.chart} ids={GANTT_CHART_VIEWS} prefix="plan.gantt.chart" onPick={(chart) => onChange({ chart })} />
      <RibbonButton icon={Flame} label={t('plan.gantt.critical')} tip={t('plan.gantt.criticalTip')} pressed={state.showCritical} onClick={() => onChange({ showCritical: !state.showCritical })} />
      <RibbonButton icon={Layers} label={t('plan.gantt.baseline')} tip={t('plan.gantt.baselineTip')} pressed={state.showBaseline} onClick={() => onChange({ showBaseline: !state.showBaseline })} />
      <Choice label={t('plan.gantt.colorBy')} value={state.colorBy} ids={GANTT_COLOR_BY} prefix="plan.gantt.color" onPick={(colorBy) => onChange({ colorBy })} />
      <Choice label={t('plan.gantt.highlightLabel')} value={state.highlight} ids={GANTT_HIGHLIGHT} prefix="plan.gantt.highlight" onPick={(highlight) => onChange({ highlight })} />
      <Choice label={t('plan.gantt.showUntilLabel')} value={state.showUntil} ids={SHOW_UNTIL} prefix="plan.gantt.until" onPick={(showUntil) => onChange({ showUntil })} />
    </div>
  );
}

/** «Files»: import and export, each with its key. */
function FilesGroup({ can, actions }: Pick<Props, 'can' | 'actions'>) {
  const { t } = useTranslation('projects');
  return (
    <>
      {can.import && <RibbonButton icon={Upload} label={t('plan.ribbon.import')} tip={t('plan.ribbon.importTip')} onClick={actions.import} />}
      {can.export && <RibbonButton icon={Download} label={t('plan.ribbon.export')} tip={t('plan.ribbon.exportTip')} onClick={actions.export} />}
    </>
  );
}

/** The ribbon over the plan when it is not being edited: «View and analysis» (layout, zoom, today, expand and collapse, critical path, baseline, colour, highlight, show until, columns, import and export) and, with its key, «Data and baseline». */
export function ViewRibbon({ state, onChange, can, actions, baseline }: ViewRibbonProps) {
  const { t } = useTranslation('projects');
  const [tab, setTab] = useState('view');
  const chart = state.layout !== 'table';
  const groups: RibbonGroup[] = [
    { id: 'show', label: t('plan.ribbon.showGroup'), children: <ShowGroup state={state} onChange={onChange} can={can} actions={actions} /> },
    { id: 'analysis', label: t('plan.ribbon.analysisGroup'), children: can.gantt && chart && <AnalysisGroup state={state} onChange={onChange} /> },
    { id: 'columns', label: t('plan.ribbon.columnsGroup'), children: can.columns && <RibbonButton icon={Columns3} label={t('plan.columns.button')} tip={t('plan.columns.tip')} onClick={actions.columns} /> },
    { id: 'files', label: t('plan.ribbon.filesGroup'), children: (can.import || can.export) && <FilesGroup can={can} actions={actions} /> },
  ];
  const tabs: RibbonTab[] = [{ id: 'view', label: t('plan.ribbon.view'), groups: groups.filter((g) => !!g.children) }];
  if (baseline) tabs.push({ id: 'data', label: t('plan.baseline.tab'), groups: [{ id: 'baseline', label: t('plan.baseline.group'), children: baseline }] });
  return <Ribbon label={t('plan.ribbon.label')} value={tab} onChange={setTab} tabs={tabs} />;
}
