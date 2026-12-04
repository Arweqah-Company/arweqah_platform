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
import { EditableTable } from './editable-table';
import { blankRow, duplicate, indentRow, insertChild, insertSibling, moveRow, outdentRow, patchRow, removeRows, swapRows, type EditRow } from './plan-edit';
import { UnsavedDialog } from './unsaved-dialog';
import { usePlanEditor } from './use-plan-editor';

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
  const opts = { today: plan.today, names, lastLevel: plan.lastLevel };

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

  /** Publish needs a name on every row and a structure the API accepts; a draft is saved as it is. */
  const save = async (kind: 'draft' | 'publish') => {
    const unnamed = editor.rows.findIndex((r) => !r.name.trim());
    const problem = kind === 'publish' ? editor.problem(plan.lastLevel) : null;
    if (kind === 'publish' && unnamed >= 0) return toast.error(t('plan.edit.error.nameRequired', { row: unnamed + 1 }));
    if (problem) return toast.error(t(`plan.edit.error.${problem.code}`, { row: problem.row + 1 }));
    try {
      if (kind === 'draft') await saves.saveDraft.mutateAsync({ items: editor.inputs() });
      else await saves.publish.mutateAsync({ items: editor.inputs() });
      editor.markSaved();
      toast.success(t(kind === 'draft' ? 'plan.edit.draftSaved' : 'plan.edit.published'));
      if (kind === 'publish') onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const leave = () => (editor.dirty ? setAsking(true) : onClose());
  const busy = saves.publish.isPending || saves.saveDraft.isPending;
  return (
    <section aria-label={t('plan.edit.title')} className="flex flex-col gap-4">
      <EditRibbon hasSelection={keys.length > 0} canUndo={editor.canUndo} canRedo={editor.canRedo} actions={actions} can={{ create: can(PROJECT_KEYS.planCreate), move: can(PROJECT_KEYS.planMove), delete: can(PROJECT_KEYS.planDelete), undo: can(PROJECT_KEYS.planUndo) }} />
      <Alert tone="info">{t('plan.edit.parentNote')}</Alert>
      <p className="text-xs text-muted">{t('plan.edit.hint')}</p>
      {editor.rows.length === 0 && <div><Button variant="secondary" onClick={() => editor.commit([blankRow(0, plan.today, names)])}>{t('plan.edit.addFirst')}</Button></div>}
      <EditableTable
        rows={editor.rows} today={plan.today} team={plan.team} lastLevel={plan.lastLevel} selected={editor.selected} focus={editor.focus}
        onSelect={(key, on) => editor.setSelected((s) => { const n = new Set(s); if (on) n.add(key); else n.delete(key); return n; })}
        onSelectAll={(on) => editor.setSelected(on ? new Set(editor.rows.map((r) => r.key)) : new Set())}
        onPatch={(key, patch) => editor.commit(patchRow(editor.rows, key, patch))}
        onAddChild={(i) => editor.run(insertChild(editor.rows, i, opts), fail)}
        onAddSibling={(i) => editor.run(insertSibling(editor.rows, i, { position: 'below', ...opts }), fail)}
        onMove={(i, d) => editor.run(moveRow(editor.rows, i, d), fail)}
        onDelete={(i) => { editor.commit(removeRows(editor.rows, [i])); toast.success(t('plan.edit.removedOne')); }}
      />
      <div className="sticky bottom-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-neutral-200 bg-white p-3 shadow-lg shadow-ink/10">
        <span className="text-sm text-muted">{editor.dirty ? t('plan.edit.unsavedBadge') : t('plan.edit.noChanges')}</span>
        <span className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={leave}>{tc('actions.cancel')}</Button>
          {can(PROJECT_KEYS.planSaveDraft) && <Button variant="secondary" disabled={busy || !editor.dirty} onClick={() => save('draft')}>{t('plan.edit.saveDraft')}</Button>}
          {can(PROJECT_KEYS.planSave) && <Button disabled={busy} onClick={() => save('publish')}>{t('plan.edit.save')}</Button>}
        </span>
      </div>
      <UnsavedDialog open={asking} count={editor.dirty ? 1 : 0} onClose={() => setAsking(false)} onDiscard={onClose} onKeep={() => setAsking(false)} onSaveDraft={async () => { await save('draft'); setAsking(false); onClose(); }} canDraft={can(PROJECT_KEYS.planSaveDraft)} />
    </section>
  );
}
