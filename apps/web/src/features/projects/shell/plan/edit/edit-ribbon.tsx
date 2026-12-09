import { ArrowDownToLine, ArrowUpToLine, ArrowLeftRight, CalendarClock, CalendarOff, Calculator, Copy, Flag, IndentDecrease, IndentIncrease, Link2, Link2Off, Redo2, Ruler, Trash2, Undo2, Workflow } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlanDateMode } from '@arweqah-platform/shared';
import { DateInput, Ribbon, RibbonButton } from '@/shared/ui';
import type { RibbonGroup } from '@/shared/ui/ribbon';

export interface EditRibbonProps {
  hasSelection: boolean;
  canUndo: boolean;
  canRedo: boolean;
  dateMode: PlanDateMode;
  dataDate: string | null;
  onDataDate: (v: string | null) => void;
  can: { create: boolean; move: boolean; delete: boolean; undo: boolean; dates: boolean; deps: boolean; schedule: boolean };
  actions: { undo: () => void; redo: () => void; insertBelow: () => void; insertAbove: () => void; duplicate: () => void; swap: () => void; indent: () => void; outdent: () => void; remove: () => void; toggleMode: () => void; calculate: () => void; fit: () => void; schedule: () => void; link: () => void; unlink: () => void; calendar: () => void; start: () => void };
}

type Label = (id: string) => { label: string; tip: string };

/** The «Rows» groups: undo and redo, insert, structure, delete; each only with its key. */
function rowGroups({ hasSelection, canUndo, canRedo, can, actions }: EditRibbonProps, b: Label, t: (k: string) => string): RibbonGroup[] {
  const groups: RibbonGroup[] = [
    { id: 'edit', label: t('plan.edit.ribbon.editGroup'), children: can.undo && (<><RibbonButton icon={Undo2} {...b('undo')} disabled={!canUndo} onClick={actions.undo} /><RibbonButton icon={Redo2} {...b('redo')} disabled={!canRedo} onClick={actions.redo} /></>) },
    { id: 'insert', label: t('plan.edit.ribbon.insertGroup'), children: can.create && (<><RibbonButton icon={ArrowDownToLine} {...b('insertBelow')} disabled={!hasSelection} onClick={actions.insertBelow} /><RibbonButton icon={ArrowUpToLine} {...b('insertAbove')} disabled={!hasSelection} onClick={actions.insertAbove} /><RibbonButton icon={Copy} {...b('duplicate')} disabled={!hasSelection} onClick={actions.duplicate} /></>) },
    { id: 'structure', label: t('plan.edit.ribbon.structureGroup'), children: can.move && (<><RibbonButton icon={ArrowLeftRight} {...b('swap')} onClick={actions.swap} /><RibbonButton icon={IndentIncrease} {...b('indent')} disabled={!hasSelection} onClick={actions.indent} /><RibbonButton icon={IndentDecrease} {...b('outdent')} disabled={!hasSelection} onClick={actions.outdent} /></>) },
    { id: 'delete', label: t('plan.edit.ribbon.deleteGroup'), children: can.delete && <RibbonButton icon={Trash2} {...b('remove')} tone="danger" disabled={!hasSelection} onClick={actions.remove} /> },
  ];
  return groups.filter((g) => !!g.children);
}

/** The «Dates and scheduling» groups: the date method, calculate now, fit, the data date; and the dependency buttons. */
function dateGroups({ hasSelection, dateMode, dataDate, onDataDate, can, actions }: EditRibbonProps, b: Label, t: (k: string) => string): RibbonGroup[] {
  const groups: RibbonGroup[] = [
    { id: 'mode', label: t('plan.edit.ribbon.datesGroup'), children: can.dates && (<><RibbonButton icon={CalendarClock} label={t(`plan.edit.ribbon.mode.${dateMode}`)} tip={t('plan.edit.tip.mode')} pressed={dateMode === 'auto'} onClick={actions.toggleMode} /><RibbonButton icon={Calculator} {...b('calculate')} onClick={actions.calculate} /><RibbonButton icon={Ruler} {...b('fit')} onClick={actions.fit} /><RibbonButton icon={Flag} {...b('start')} onClick={actions.start} /><RibbonButton icon={CalendarOff} {...b('calendar')} onClick={actions.calendar} /><label className="flex flex-col items-center gap-1 px-2 text-[0.7rem] font-semibold" title={t('plan.edit.tip.dataDate')}>{t('plan.edit.ribbon.dataDate')}<DateInput aria-label={t('plan.edit.ribbon.dataDate')} value={dataDate ?? ''} onChange={(e) => onDataDate(e.target.value || null)} /></label></>) },
    { id: 'deps', label: t('plan.edit.ribbon.depsGroup'), children: (can.schedule || can.deps) && (<>{can.schedule && <RibbonButton icon={Workflow} {...b('schedule')} onClick={actions.schedule} />}{can.deps && <><RibbonButton icon={Link2} {...b('link')} disabled={!hasSelection} onClick={actions.link} /><RibbonButton icon={Link2Off} {...b('unlink')} disabled={!hasSelection} onClick={actions.unlink} /></>}</>) },
  ];
  return groups.filter((g) => !!g.children);
}

/** The ribbon of the edit mode: «Rows» and «Dates and scheduling». Each button shows only with its key and explains itself on hover. */
export function EditRibbon(props: EditRibbonProps) {
  const { t } = useTranslation('projects');
  const [tab, setTab] = useState('rows');
  const b: Label = (id) => ({ label: t(`plan.edit.ribbon.${id}`), tip: t(`plan.edit.tip.${id}`) });
  return (
    <Ribbon
      label={t('plan.edit.ribbon.label')}
      value={tab}
      onChange={setTab}
      tabs={[{ id: 'rows', label: t('plan.edit.ribbon.rows'), groups: rowGroups(props, b, t) }, { id: 'dates', label: t('plan.edit.ribbon.dates'), groups: dateGroups(props, b, t) }]}
    />
  );
}
