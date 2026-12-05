import { useSyncExternalStore, type PointerEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

const KEY = 'project-plan-widths';
const MIN = 48;
const MAX = 720;
type Widths = Record<string, number>;
const listeners = new Set<() => void>();

const read = (): Widths => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Widths | null;
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
};
let widths: Widths = read();

function store(next: Widths): void {
  widths = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* not saved: still applied now */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The widths a person gave the plan's columns and the splitter between the table and the chart («split»), remembered in this browser. A column never narrower than 48 px or wider than 720. */
export function useColumnWidths() {
  const current = useSyncExternalStore(subscribe, () => widths);
  return {
    widths: current,
    set: (key: string, px: number) => store({ ...widths, [key]: Math.round(Math.max(MIN, Math.min(MAX, px))) }),
    clear: (key?: string) => store(key ? Object.fromEntries(Object.entries(widths).filter(([k]) => k !== key)) : {}),
  };
}

/** A header cell with a grip on its end edge: drag it to change the column's width, double-click to give the width back to the table. */
export function ResizableTh({ id, className, children }: { id: string; className: string; children?: ReactNode }) {
  const { t } = useTranslation('projects');
  const { widths: w, set, clear } = useColumnWidths();
  const begin = (e: PointerEvent<HTMLSpanElement>) => {
    const th = e.currentTarget.parentElement as HTMLElement;
    const rtl = getComputedStyle(th).direction === 'rtl';
    const x0 = e.clientX;
    const w0 = th.getBoundingClientRect().width;
    e.currentTarget.setPointerCapture(e.pointerId);
    const move = (m: globalThis.PointerEvent) => set(id, w0 + (rtl ? x0 - m.clientX : m.clientX - x0));
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };
  return (
    <th scope="col" className={`${className} relative`} style={w[id] ? { width: w[id], minWidth: w[id], maxWidth: w[id] } : undefined}>
      <span className="block overflow-hidden text-ellipsis">{children}</span>
      <span role="separator" aria-orientation="vertical" aria-label={t('plan.resize')} title={t('plan.resizeHint')} onPointerDown={begin} onDoubleClick={() => clear(id)} className="absolute inset-y-0 end-0 z-10 w-2 cursor-col-resize touch-none hover:bg-link/30" />
    </th>
  );
}

/** The bar between the table and the chart: drag it to widen or narrow the table (the chart takes the rest), double-click to give the table its own width back. `edge` is the table's side that faces the chart. */
export function Splitter({ target, edge }: { target: React.RefObject<HTMLElement | null>; edge: 'left' | 'right' }) {
  const { t } = useTranslation('projects');
  const { set, clear } = useColumnWidths();
  const begin = (e: PointerEvent<HTMLDivElement>) => {
    const x0 = e.clientX;
    const w0 = target.current?.getBoundingClientRect().width ?? 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    const move = (m: globalThis.PointerEvent) => set('split', w0 + (edge === 'right' ? m.clientX - x0 : x0 - m.clientX));
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };
  return <div role="separator" aria-orientation="vertical" aria-label={t('plan.splitter')} title={t('plan.resizeHint')} onPointerDown={begin} onDoubleClick={() => clear('split')} className={`absolute inset-y-0 z-30 w-2 cursor-col-resize touch-none hover:bg-link/30 ${edge === 'right' ? 'end-0' : 'start-0'}`} />;
}
