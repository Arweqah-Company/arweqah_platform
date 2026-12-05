import { useEffect, type RefObject } from 'react';
import { type GridRange } from './plan-paste';

interface Actions {
  /** The text of the range for the clipboard. */
  copy: (range: GridRange) => string;
  /** Text arrived from the clipboard: write it into the range. */
  paste: (text: string, range: GridRange) => void;
  /** Empty the cells of the range. */
  clear: (range: GridRange) => void;
  /** «Fill down». */
  fillDown: (range: GridRange) => void;
}

/** Does the browser own this event: a caret or a text selection inside one cell? A one-cell range with some text selected keeps the normal copy. */
const inText = (box: HTMLElement | null): boolean => {
  const el = document.activeElement as HTMLInputElement | null;
  return !!box?.contains(el) && el?.tagName === 'INPUT' && el.selectionStart !== el.selectionEnd;
};

/** Copy, paste, delete and «fill down» (Ctrl+D) on the selected block of cells. One cell keeps the normal behaviour of its box (typing, deleting a letter, pasting one value) unless the paste or the copy is about several cells. */
export function useGridClipboard(scope: RefObject<HTMLElement | null>, range: GridRange | null, multi: boolean, on: Actions): void {
  useEffect(() => {
    const box = scope.current;
    if (!box || !range) return;
    const mine = () => box.contains(document.activeElement) || box.contains(window.getSelection()?.anchorNode ?? null);
    const copy = (e: ClipboardEvent) => {
      if (!mine() || (!multi && inText(box)) || !multi) return;
      e.preventDefault();
      e.clipboardData?.setData('text/plain', on.copy(range));
    };
    const paste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (!mine() || !(multi || /[\t\n]/.test(text.replace(/\n$/, '')))) return;
      e.preventDefault();
      on.paste(text.replace(/\r?\n$/, ''), range);
    };
    const key = (e: KeyboardEvent) => {
      if (!mine() || !multi) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); on.clear(range); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); on.fillDown(range); }
    };
    document.addEventListener('copy', copy);
    document.addEventListener('paste', paste);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('copy', copy);
      document.removeEventListener('paste', paste);
      document.removeEventListener('keydown', key);
    };
  }, [scope, range, multi, on]);
}
