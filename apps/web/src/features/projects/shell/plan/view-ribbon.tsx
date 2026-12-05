import { ChevronsDownUp, ChevronsUpDown, Columns3, Download, Flame, Layers, LocateFixed, Upload } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Ribbon, RibbonButton, Select, SegmentedControl } from '@/shared/ui';
import { GANTT_COLOR_BY, GANTT_HIGHLIGHT, SHOW_UNTIL, type GanttColorBy, type GanttHighlight, type PlanLayout, type ShowUntil } from './gantt/gantt-options';
import { GANTT_SCALES, type GanttScale } from './gantt/gantt-scale';

export interface ViewState {
  layout: PlanLayout;
  scale: GanttScale;
  showCritical: boolean;
  showBaseline: boolean;
  colorBy: GanttColorBy;
  highlight: GanttHighlight;
  showUntil: ShowUntil;
}

export interface ViewRibbonProps {
  state: ViewState;
  onChange: (patch: Partial<ViewState>) => void;
  can: { gantt: boolean; columns: boolean; import: boolean; export: boolean };
  /** The baseline cycle buttons (the «Data and baseline» tab), or null when the person may not see them. */
  baseline: ReactNode | null;
  actions: { today: () => void; expand: () => void; collapse: () => void; columns: () => void; import: () => void; export: () => void };
}

const pick = <T extends string>(ids: readonly T[], t: (k: string) => string, prefix: string) => ids.map((id) => ({ id, label: t(`${prefix}.${id}`) }));

/** The ribbon over the plan when it is not being edited: «View and analysis» (table / table + Gantt / Gantt, zoom, today, expand and collapse, critical path, colour by, highlight, show until, columns, import and export). Each control shows only with its key. */
export function ViewRibbon({ state, onChange, can, actions, baseline }: ViewRibbonProps) {
  const { t } = useTranslation('projects');
  const [tab, setTab] = useState('view');
  const sel = <T extends string>(label: string, value: T, ids: readonly T[], prefix: string, set: (v: T) => void) => (
    <Select aria-label={label} title={label} value={value} onChange={(e) => set(e.target.value as T)} className="min-w-28">
      {ids.map((id) => <option key={id} value={id}>{t(`${prefix}.${id}`)}</option>)}
    </Select>
  );
  const layouts = pick(can.gantt ? (['table', 'split', 'gantt'] as const) : (['table'] as const), t, 'plan.gantt.layout');
  const chart = state.layout !== 'table';
  return (
    <Ribbon
      label={t('plan.ribbon.label')}
      value={tab}
      onChange={setTab}
      tabs={[{
        id: 'view', label: t('plan.ribbon.view'),
        groups: [
          { id: 'show', label: t('plan.ribbon.showGroup'), children: <div className="flex flex-wrap items-center gap-2">{can.gantt && <SegmentedControl label={t('plan.gantt.layoutLabel')} value={state.layout} onChange={(layout) => onChange({ layout })} choices={layouts} />}{chart && sel(t('plan.gantt.scaleLabel'), state.scale, GANTT_SCALES, 'plan.gantt.scale', (scale) => onChange({ scale }))}{chart && <RibbonButton icon={LocateFixed} label={t('plan.gantt.today')} tip={t('plan.gantt.todayTip')} onClick={actions.today} />}<RibbonButton icon={ChevronsUpDown} label={t('plan.expandAll')} onClick={actions.expand} /><RibbonButton icon={ChevronsDownUp} label={t('plan.collapseAll')} onClick={actions.collapse} /></div> },
          { id: 'analysis', label: t('plan.ribbon.analysisGroup'), children: can.gantt && chart && <div className="flex flex-wrap items-center gap-2"><RibbonButton icon={Flame} label={t('plan.gantt.critical')} tip={t('plan.gantt.criticalTip')} pressed={state.showCritical} onClick={() => onChange({ showCritical: !state.showCritical })} /><RibbonButton icon={Layers} label={t('plan.gantt.baseline')} tip={t('plan.gantt.baselineTip')} pressed={state.showBaseline} onClick={() => onChange({ showBaseline: !state.showBaseline })} />{sel(t('plan.gantt.colorBy'), state.colorBy, GANTT_COLOR_BY, 'plan.gantt.color', (colorBy) => onChange({ colorBy }))}{sel(t('plan.gantt.highlightLabel'), state.highlight, GANTT_HIGHLIGHT, 'plan.gantt.highlight', (highlight) => onChange({ highlight }))}{sel(t('plan.gantt.showUntilLabel'), state.showUntil, SHOW_UNTIL, 'plan.gantt.until', (showUntil) => onChange({ showUntil }))}</div> },
          { id: 'columns', label: t('plan.ribbon.columnsGroup'), children: can.columns && <RibbonButton icon={Columns3} label={t('plan.columns.button')} tip={t('plan.columns.tip')} onClick={actions.columns} /> },
          { id: 'files', label: t('plan.ribbon.filesGroup'), children: (can.import || can.export) && <>{can.import && <RibbonButton icon={Upload} label={t('plan.ribbon.import')} tip={t('plan.ribbon.importTip')} onClick={actions.import} />}{can.export && <RibbonButton icon={Download} label={t('plan.ribbon.export')} tip={t('plan.ribbon.exportTip')} onClick={actions.export} />}</> },
        ].filter((g) => !!g.children),
      }, ...(baseline ? [{ id: 'data', label: t('plan.baseline.tab'), groups: [{ id: 'baseline', label: t('plan.baseline.group'), children: baseline }] }] : [])]}
    />
  );
}
