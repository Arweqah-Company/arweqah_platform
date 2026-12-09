import { useEffect } from 'react';

interface Shortcuts {
  undo: () => void;
  redo: () => void;
  /** Ctrl+S: save as a draft (the browser's own save is always stopped). */
  saveDraft: (() => void) | null;
}

/** Which command a key press is, or null. Ctrl+Z is left to a text box while typing in one (it has its own undo). */
export function commandOf(e: Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'key' | 'shiftKey' | 'target'>): 'save' | 'undo' | 'redo' | null {
  if (!(e.ctrlKey || e.metaKey)) return null;
  const key = e.key.toLowerCase();
  if (key === 's') return 'save';
  if (key === 'y' || (key === 'z' && e.shiftKey)) return 'redo';
  const typing = e.target instanceof HTMLInputElement && e.target.type === 'text';
  return key === 'z' && !typing ? 'undo' : null;
}

/** The keys of the edit mode: Ctrl+Z undoes (not while typing in a text box, which has its own undo), Ctrl+Y or Ctrl+Shift+Z redoes, Ctrl+S saves a draft. */
export function usePlanShortcuts({ undo, redo, saveDraft }: Shortcuts): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const command = commandOf(e);
      if (!command) return;
      e.preventDefault();
      if (command === 'save') saveDraft?.();
      else if (command === 'undo') undo();
      else redo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
}
