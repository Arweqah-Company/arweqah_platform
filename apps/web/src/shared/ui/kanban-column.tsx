import type { ReactNode, Ref } from 'react';
import { cn } from '../lib/cn';

/**
 * One column of a Kanban board: title, count, cards. Fixed width so a phone scrolls the board sideways. The title stays in place and only the cards
 * scroll inside the column (its height follows the screen), so a long column never makes the whole page grow (FR-234).
 */
export function KanbanColumn({ title, count, children, columnRef, highlighted = false }: { title: string; count: number; children: ReactNode; columnRef?: Ref<HTMLElement>; highlighted?: boolean }) {
  return (
    <section ref={columnRef} aria-label={title} className={cn('flex w-72 shrink-0 flex-col gap-3 rounded-3xl bg-neutral-50 p-3 transition-shadow', highlighted && 'ring-2 ring-link')}>
      <h3 className="flex items-center justify-between px-1 text-sm font-bold">
        <span>{title}</span>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs text-muted" dir="ltr">{count}</span>
      </h3>
      <ul tabIndex={0} className="-mx-1 flex min-h-16 max-h-[max(20rem,calc(100dvh-20rem))] flex-col gap-2 overflow-y-auto overscroll-contain px-1 py-0.5">{children}</ul>
    </section>
  );
}
