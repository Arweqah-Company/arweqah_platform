import { ProgressSplit, type SplitPart } from './progress-split';

export interface HealthPart {
  key: string;
  label: string;
  value: number;
  /** The part's colour (brand tokens only); the legend carries the name and the count, so colour never carries the meaning alone. */
  tone: 'success' | 'warning' | 'danger';
}

const FILL: Record<HealthPart['tone'], SplitPart['fill']> = { success: 'fill-green-400', warning: 'fill-yellow-300', danger: 'fill-danger-700' };

/** How projects divide by health: one bar sized by each part's share, and a legend with every name and count. */
export function HealthBar({ parts, label, className }: { parts: HealthPart[]; label: string; className?: string }) {
  return <ProgressSplit label={label} className={className} parts={parts.map((p) => ({ key: p.key, label: p.label, value: p.value, fill: FILL[p.tone] }))} />;
}
