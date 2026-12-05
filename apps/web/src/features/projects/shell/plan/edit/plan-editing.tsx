import type { PlanDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button } from '@/shared/ui';
import { usePlanSaves } from '../../../api';
import { useProjectKeys } from '../../project-access';
import { PROJECT_KEYS } from '../../project-keys';
import { EditRibbon } from './edit-ribbon';
import type { EditableTableProps } from './editable-table';
import { EditBody } from './edit-body';
import { useChartEdits } from './use-chart-edits';
import { BulkBar } from './bulk-bar';
import { blankRow, bulkChange, duplicate, indentRow, insertChild, insertSibling, moveRow, moveSubtree, outdentRow, patchRow, removeRows, shiftDates, swapRows, type BulkResult, type EditRow } from './plan-edit';
import { usePlanShortcuts } from './use-plan-shortcuts';
import { CalendarDialog } from './calendar-dialog';
import { StartDialog } from './start-dialog';
import { DependenciesDialog } from './dependencies-dialog';
import { useScheduleActions } from './use-schedule-actions';
import { UnsavedDialog } from './unsaved-dialog';
import { usePlanEditor } from './use-plan-editor';
import { useGridEdits } from './use-grid-edits';
import { PlanLegend, usedTones } from '../plan-bands';
import { ToneNamesDialog } from './tone-names-dialog';
import { useRowTones } from './use-row-tones';

interface Props {
  projectId: string;
  plan: PlanDto;
  start: EditRow[];
  onClose: () => void;
}

const NAME_KEYS = ['stage', 'deliverable', 'general', 'detailed'] as const;

/** The plan in edit mode: the ribbon, the tip line, the editable table and the bar that saves it as a draft, publishes it or cancels. Leaving with changes asks what to do with them. */
export function PlanEditing({ projectId, plan, start, onClose }: Props) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const editor = usePlanEditor(start);
  const saves = usePlanSaves(projectId);
  const [asking, setAsking] = useState(false);
  const names = NAME_KEYS.map((k) => t(`plan.edit.newName.${k}`));
  const fail = (code: string) => toast.error(t(`plan.edit.error.${code}`));
  const keys = [...editor.selected];
  const indexes = editor.rows.flatMap((r, i) => (editor.selected.has(r.key) ? [i] : []));
  const first = indexes[0];
  const needOne = (go: (index: number) => void) => (first === undefined ? fail('selectOne') : go(first));
  const sched = useScheduleActions(editor, plan, plan.dateMode);
  const opts = { today: plan.today, names, lastLevel: plan.lastLevel, cal: sched.ctx.cal };

  /** One bulk change over the ticked rows with nothing under them: says how many took it, or asks for detailed rows. */
  const bulk = (apply: (rows: EditRow[]) => BulkResult, done: (n: number) => string) => {
    const result = apply(editor.rows);
    if (result.count === 0) return fail('selectLeaves');
    editor.commit(result.rows);
    toast.success(done(result.count));
  };
  const bulkActions = {
    onAssign: (who: string | null) => bulk((r) => bulkChange(r, editor.selected, () => ({ assigneeUserId: who })), (n) => t('plan.bulk.assigned', { n })),
    onProgress: (value: number) => bulk((r) => bulkChange(r, editor.selected, () => ({ progress: value })), () => t('plan.bulk.progressSet', { n: value })),
    onShift: (days: number) => bulk((r) => shiftDates(r, editor.selected, days, sched.ctx.cal), (n) => t('plan.bulk.shifted', { n, days: Math.abs(days), way: days > 0 ? '+' : '−' })),
    onMilestone: () => bulk((r) => bulkChange(r, editor.selected, (row) => ({ milestone: !row.milestone })), (n) => t('plan.bulk.milestoneSet', { n })),
  };

  const actions = {
    undo: editor.undo, redo: editor.redo,
    insertBelow: () => needOne((i) => editor.run(insertSibling(editor.rows, i, { position: 'below', ...opts }), fail)),
    insertAbove: () => needOne((i) => editor.run(insertSibling(editor.rows, i, { position: 'above', ...opts }), fail)),
    duplicate: () => needOne((i) => editor.run(duplicate(editor.rows, i), fail)),
    swap: () => editor.run(swapRows(editor.rows, indexes), fail),
    indent: () => needOne((i) => editor.run(indentRow(editor.rows, i, plan.lastLevel), fail)),
    outdent: () => needOne((i) => editor.run(outdentRow(editor.rows, i), fail)),
    remove: () => { if (first === undefined) return fail('selectOne'); editor.commit(removeRows(editor.rows, indexes)); editor.setSelected(new Set()); toast.success(t('plan.edit.removed', { n: indexes.length })); },
  };

  const tones = useRowTones(editor, plan, can(PROJECT_KEYS.planEdit));
  const grid = useGridEdits(editor, sched.ctx, { dateMode: sched.dateMode, plan, allowed: tones.allowed });

  const tableProps: EditableTableProps = {
    grid,
    tones: tones.tableProps,
    rows: editor.rows, ctx: sched.ctx, dateMode: sched.dateMode, onDuration: sched.duration, onOpenDeps: sched.openDeps, onLinksText: sched.typed, canDeps: can(PROJECT_KEYS.planEditDeps), can: { create: can(PROJECT_KEYS.planCreate), move: can(PROJECT_KEYS.planMove), delete: can(PROJECT_KEYS.planDelete) }, team: plan.team, lastLevel: plan.lastLevel, selected: editor.selected, focus: editor.focus,
    onSelect: (key, on) => editor.setSelected((s) => { const n = new Set(s); if (on) n.add(key); else n.delete(key); return n; }),
    onSelectAll: (on) => editor.setSelected(on ? new Set(editor.rows.map((r) => r.key)) : new Set()),
    onPatch: (key, patch) => editor.commit(patchRow(editor.rows, key, patch)),
    onAddChild: (i) => editor.run(insertChild(editor.rows, i, opts), fail),
    onAddSibling: (i) => editor.run(insertSibling(editor.rows, i, { position: 'below', ...opts }), fail),
    onMove: (i, d) => editor.run(moveRow(editor.rows, i, d), fail),
    onDrop: (from, before) => editor.run(moveSubtree(editor.rows, from, before), fail),
    onAddRoot: () => editor.commit([...editor.rows, blankRow(0, plan.today, names, sched.ctx.cal)]),
    onDelete: (i) => { editor.commit(removeRows(editor.rows, [i])); toast.success(t('plan.edit.removedOne')); },
  };
  const chartEdit = useChartEdits(editor, sched, plan);

  /** Publish needs a name on every row and a structure the API accepts; a draft is saved as it is. */
  const save = async (kind: 'draft' | 'publish') => {
    const unnamed = editor.rows.findIndex((r) => !r.name.trim());
    const problem = kind === 'publish' ? editor.problem(plan.lastLevel) : null;
    if (kind === 'publish' && unnamed >= 0) return toast.error(t('plan.edit.error.nameRequired', { row: unnamed + 1 }));
    if (problem) return toast.error(t(`plan.edit.error.${problem.code}`, { row: problem.row + 1 }));
    try {
      if (kind === 'draft') await saves.saveDraft.mutateAsync({ items: editor.inputs(), dateMode: sched.dateMode, dataDate: sched.dataDate, calendar: sched.calendar, projectStart: sched.projectStart, toneNames: tones.names });
      else await saves.publish.mutateAsync({ items: editor.inputs(), dateMode: sched.dateMode, dataDate: sched.dataDate, calendar: sched.calendar, projectStart: sched.projectStart, toneNames: tones.names });
      editor.markSaved();
      toast.success(t(kind === 'draft' ? 'plan.edit.draftSaved' : 'plan.edit.published'));
      if (kind === 'publish') onClose();
    } catch (error) {
      toast.error((error as { code?: string }).code === 'PLN-10' ? t('plan.baseline.error.PLN-10') : errorMessage(tc, error));
    }
  };
  usePlanShortcuts({ undo: editor.undo, redo: editor.redo, saveDraft: can(PROJECT_KEYS.planSaveDraft) ? () => void save('draft') : null });
  const leave = () => (editor.dirty ? setAsking(true) : onClose());
  const busy = saves.publish.isPending || saves.saveDraft.isPending;
  return (
    <section aria-label={t('plan.edit.title')} className="flex flex-col gap-4">
      <EditRibbon hasSelection={keys.length > 0} canUndo={editor.canUndo} canRedo={editor.canRedo} dateMode={sched.dateMode} dataDate={sched.dataDate} onDataDate={sched.setDataDate} actions={{ ...actions, toggleMode: sched.toggleMode, calculate: sched.calculate, fit: sched.fit, schedule: sched.schedule, link: sched.link, unlink: sched.unlink, calendar: sched.openCalendar, start: sched.openStart }} can={{ create: can(PROJECT_KEYS.planCreate), move: can(PROJECT_KEYS.planMove), delete: can(PROJECT_KEYS.planDelete), undo: can(PROJECT_KEYS.planUndo), dates: can(PROJECT_KEYS.planEdit), deps: can(PROJECT_KEYS.planEditDeps), schedule: can(PROJECT_KEYS.planScheduleDeps) }} />
      <Alert tone="info">{t('plan.edit.parentNote')}</Alert>
      <p className="text-xs text-muted">{t('plan.edit.hint')}</p>
      {keys.length > 0 && <BulkBar count={keys.length} team={plan.team} onTone={tones.onTone} toneNames={tones.names} can={{ assign: can(PROJECT_KEYS.planAssign), progress: can(PROJECT_KEYS.planEditProgress), shift: can(PROJECT_KEYS.planEdit), milestone: can(PROJECT_KEYS.planMilestone) }} {...bulkActions} onClear={() => editor.setSelected(new Set())} />}
      {editor.rows.length === 0 && <div><Button variant="secondary" onClick={() => editor.commit([blankRow(0, plan.today, names, sched.ctx.cal)])}>{t('plan.edit.addFirst')}</Button></div>}
      <EditBody table={tableProps} plan={plan} dataDate={sched.dataDate} calendar={sched.calendar} edit={chartEdit} canGantt={can(PROJECT_KEYS.planViewGantt)} />
      <PlanLegend tones={usedTones(editor.rows, tones.names, (tone) => t(`plan.tone.${tone}`))} />
      <SaveBar dirty={editor.dirty} changes={editor.changes} busy={busy} canDraft={can(PROJECT_KEYS.planSaveDraft)} canSave={can(PROJECT_KEYS.planSave)} onLeave={leave} onSave={save} />
      <ToneNamesDialog open={tones.naming} names={tones.names} onSave={tones.setNames} onClose={() => tones.setNaming(false)} />
      <StartDialog key={sched.startDay} open={sched.startOpen} start={sched.startDay} onSave={sched.saveStart} onClose={sched.closeStart} />
      <CalendarDialog open={sched.calendarOpen} calendar={sched.calendar} onChange={sched.saveCalendar} onClose={sched.closeCalendar} />
      <DependenciesDialog key={sched.depsOf ?? 'none'} open={sched.depsOf !== null} row={sched.depsOf === null ? null : (editor.rows[sched.depsOf] ?? null)} rows={editor.rows} ctx={sched.ctx} onSave={sched.saveDeps} onClose={sched.closeDeps} />
      <UnsavedDialog open={asking} count={editor.dirty ? 1 : 0} onClose={() => setAsking(false)} onDiscard={onClose} onKeep={() => setAsking(false)} onSaveDraft={async () => { await save('draft'); setAsking(false); onClose(); }} canDraft={can(PROJECT_KEYS.planSaveDraft)} />
    </section>
  );
}

interface SaveBarProps {
  dirty: boolean;
  changes: number;
  busy: boolean;
  canDraft: boolean;
  canSave: boolean;
  onLeave: () => void;
  onSave: (kind: 'draft' | 'publish') => void;
}

/** The bar under the table: whether there are unsaved changes, and cancel, save as a draft and save the plan (each with its key). */
function SaveBar({ dirty, changes, busy, canDraft, canSave, onLeave, onSave }: SaveBarProps) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  return (
    <div className="sticky bottom-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-neutral-200 bg-white p-3 shadow-lg shadow-ink/10">
      <span className="text-sm text-muted">{dirty ? t('plan.edit.unsavedCount', { count: changes }) : t('plan.edit.noChanges')}</span>
      <span className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={onLeave}>{tc('actions.cancel')}</Button>
        {canDraft && <Button variant="secondary" disabled={busy || !dirty} onClick={() => onSave('draft')}>{t('plan.edit.saveDraft')}</Button>}
        {canSave && <Button disabled={busy} onClick={() => onSave('publish')}>{t('plan.edit.save')}</Button>}
      </span>
    </div>
  );
}
