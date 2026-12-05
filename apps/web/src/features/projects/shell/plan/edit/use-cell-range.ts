import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { PASTE_COLUMNS, type GridRange } from './plan-paste';

/** The first editable column sits after the grip, the tick box and the number. */
const FIRST = 3;
interface Cell {
  row: number;
  col: number;
}

/** The cell under an element: its row (`data-row`) and its column among the editable ones. */
function cellOf(target: EventTarget | null): Cell | null {
  const td = (target as HTMLElement | null)?.closest?.('td');
  const row = td?.closest<HTMLElement>('tr[data-row]');
  if (!td || !row) return null;
  const col = td.cellIndex - FIRST;
  return col >= 0 && col < PASTE_COLUMNS.length ? { row: Number(row.dataset.row), col } : null;
}

const toRange = (a: Cell, b: Cell): GridRange => ({ r0: Math.min(a.row, b.row), r1: Math.max(a.row, b.row), c0: Math.min(a.col, b.col), c1: Math.max(a.col, b.col) });

/** A click on a column header selects the whole column. */
function columnRange(th: HTMLTableCellElement, rows: number): GridRange | null {
  const col = th.cellIndex - FIRST;
  return col >= 0 && col < PASTE_COLUMNS.length ? { r0: 0, r1: rows - 1, c0: col, c1: col } : null;
}

/** A click on a row number selects the whole row. */
function rowRange(td: HTMLTableCellElement): GridRange | null {
  const row = td.closest<HTMLElement>('tr[data-row]');
  return row && td.cellIndex === 2 ? { r0: Number(row.dataset.row), r1: Number(row.dataset.row), c0: 0, c1: PASTE_COLUMNS.length - 1 } : null;
}

/** What a click on a header or on a row number selects, or null when it was on something else (a box, a button, a resize grip). */
function bigRange(target: EventTarget | null, rows: number): GridRange | null {
  const el = target as HTMLElement | null;
  if (el?.closest('[role="separator"],input,button,select')) return null;
  const th = el?.closest('th');
  if (th) return columnRange(th, rows);
  const td = el?.closest('td');
  return td ? rowRange(td) : null;
}

/** The block of cells selected in the edit table: the focused cell, a drag from a cell to another, Shift + click, a click on a column header or on a row number. The cells in the block get `data-sel` (the table paints them). */
export function useCellRange(scope: RefObject<HTMLElement | null>, rows: number) {
  const [range, setRange] = useState<GridRange | null>(null);
  const anchor = useRef<Cell | null>(null);
  const dragging = useRef(false);
  const shifted = useRef(false);

  useEffect(() => {
    const box = scope.current;
    if (!box) return;
    const down = (e: PointerEvent) => {
      const big = bigRange(e.target, rows);
      if (big) { setRange(big); anchor.current = { row: big.r0, col: big.c0 }; return; }
      const cell = cellOf(e.target);
      if (!cell) return;
      shifted.current = e.shiftKey;
      dragging.current = !e.shiftKey;
      if (e.shiftKey && anchor.current) { setRange(toRange(anchor.current, cell)); e.preventDefault(); } else anchor.current = cell;
    };
    const over = (e: PointerEvent) => {
      const cell = dragging.current ? cellOf(e.target) : null;
      if (!cell || !anchor.current || (cell.row === anchor.current.row && cell.col === anchor.current.col && !range)) return;
      setRange(toRange(anchor.current, cell));
      window.getSelection()?.removeAllRanges();
    };
    const focus = (e: FocusEvent) => {
      const cell = cellOf(e.target);
      if (!cell || shifted.current) { shifted.current = false; return; }
      anchor.current = cell;
      setRange({ r0: cell.row, r1: cell.row, c0: cell.col, c1: cell.col });
    };
    const up = () => { dragging.current = false; };
    box.addEventListener('pointerdown', down);
    box.addEventListener('pointerover', over);
    box.addEventListener('focusin', focus);
    window.addEventListener('pointerup', up);
    return () => {
      box.removeEventListener('pointerdown', down);
      box.removeEventListener('pointerover', over);
      box.removeEventListener('focusin', focus);
      window.removeEventListener('pointerup', up);
    };
  }, [scope, rows, range]);

  useLayoutEffect(() => {
    scope.current?.querySelectorAll('td[data-sel]').forEach((td) => td.removeAttribute('data-sel'));
    if (!range) return;
    for (let r = range.r0; r <= range.r1; r += 1) {
      const tr = scope.current?.querySelector(`tr[data-row="${r}"]`);
      for (let c = range.c0; c <= range.c1; c += 1) tr?.children.item(c + FIRST)?.setAttribute('data-sel', 'true');
    }
  });
  const multi = range !== null && (range.r1 > range.r0 || range.c1 > range.c0);
  return { range, multi, clear: () => setRange(null) };
}
