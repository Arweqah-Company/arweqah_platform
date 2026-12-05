import { useState, type DragEvent } from 'react';

/** Drag and drop of table rows by a grip: which row is dragged, which one the pointer is over, and the props of the grip and of every row. */
export function useDragRows(onDrop: (from: number, before: number) => void) {
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const end = () => {
    setDragging(null);
    setOver(null);
  };
  return {
    over,
    grip: (index: number) => ({
      draggable: true,
      onDragStart: (e: DragEvent) => {
        e.dataTransfer.effectAllowed = 'move';
        setDragging(index);
      },
      onDragEnd: end,
    }),
    row: (index: number) => ({
      onDragOver: (e: DragEvent) => {
        if (dragging === null) return;
        e.preventDefault();
        setOver(index);
      },
      onDrop: (e: DragEvent) => {
        e.preventDefault();
        if (dragging !== null) onDrop(dragging, index);
        end();
      },
    }),
  };
}
