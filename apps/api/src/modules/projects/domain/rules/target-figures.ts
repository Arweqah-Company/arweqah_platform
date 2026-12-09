import type { TargetSource, TargetWorkStatus } from '@arweqah-platform/shared';
import type { TargetMeasurementView, TargetWorkView } from '../types/project-target.types';

/** The achieved value of a target: the sum of the achieved quantity of its direct works, or the latest measurement by date (0 with none). */
export function achievedOf(source: TargetSource, works: TargetWorkView[], measurements: TargetMeasurementView[]): number {
  if (source === 'manual') return latestMeasurement(measurements)?.value ?? 0;
  return works.filter((w) => w.contribution === 'direct').reduce((sum, w) => sum + w.achieved, 0);
}

/** The latest measurement by date; on a tie the one entered last wins (the list is in entry order). */
export function latestMeasurement(measurements: TargetMeasurementView[]): TargetMeasurementView | null {
  return measurements.reduce<TargetMeasurementView | null>((best, m) => (!best || m.measuredOn >= best.measuredOn ? m : best), null);
}

/** Achieved ÷ target × 100, rounded and held between 0 and 100. */
export function percentOf(achieved: number, target: number): number {
  if (target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((achieved / target) * 100)));
}

/** A direct work that has not started and gets a quantity above zero is now in progress. */
export function statusAfterQuantity(status: TargetWorkStatus, achieved: number): TargetWorkStatus {
  return status === 'not_started' && achieved > 0 ? 'in_progress' : status;
}

/** A work past its due date that is not done. `today` is a `YYYY-MM-DD` day. */
export function isOverdue(dueOn: string | null, status: TargetWorkStatus, today: string): boolean {
  return dueOn !== null && status !== 'done' && dueOn < today;
}
