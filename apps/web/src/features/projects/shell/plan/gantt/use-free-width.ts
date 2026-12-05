import { useEffect, useState, type RefObject } from 'react';

/** The width left in `box` once `side` (a pane beside the chart) has its own: the chart is stretched to fill it, so a zoomed-out chart never leaves an empty gap. Pass `null` for `side` when the chart has the whole box. */
export function useFreeWidth(box: RefObject<HTMLElement | null>, side: RefObject<HTMLElement | null> | null): number {
  const [free, setFree] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setFree(Math.max(0, el.clientWidth - (side?.current?.offsetWidth ?? 0)));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    if (side?.current) watch.observe(side.current);
    return () => watch.disconnect();
  }, [box, side]);
  return free;
}
