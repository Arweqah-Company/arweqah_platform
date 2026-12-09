import type { PlanDto, PlanTone, PlanToneNames } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { EditRow } from './plan-edit';

interface Editor {
  rows: EditRow[];
  selected: ReadonlySet<string>;
  commit: (rows: EditRow[]) => void;
}

/** The colours of the rows being edited: painting rows (the ticked ones, or the row a menu was opened on when it is not among them), the names the project gave its colours, and the window that edits those names. */
export function useRowTones(editor: Editor, plan: PlanDto, allowed: boolean) {
  const { t } = useTranslation('projects');
  const [names, setNames] = useState<PlanToneNames>(plan.toneNames);
  const [naming, setNaming] = useState(false);
  const paint = (keys: ReadonlySet<string>, tone: PlanTone | null) => {
    if (keys.size === 0) return;
    editor.commit(editor.rows.map((r) => (keys.has(r.key) ? { ...r, tone } : r)));
    toast.success(t(tone ? 'plan.tone.colored' : 'plan.tone.cleared', { n: keys.size }));
  };
  /** The rows an action from the menu of row `index` is about. */
  const targets = (index: number): ReadonlySet<string> => {
    const key = (editor.rows[index] as EditRow).key;
    return editor.selected.has(key) ? editor.selected : new Set([key]);
  };
  const tableProps = allowed ? { names, paint: (index: number, tone: PlanTone | null) => paint(targets(index), tone), rename: () => setNaming(true) } : undefined;
  const onTone = allowed ? (tone: PlanTone | null) => paint(editor.selected, tone) : undefined;
  return { names, setNames, naming, setNaming, tableProps, onTone, allowed };
}
