import type { TargetDetailDto, TargetMeasurementDto, TargetPersonDto, TargetRowDto, TargetWorkDto } from '@arweqah-platform/shared';
import { achievedOf, isOverdue, latestMeasurement, percentOf } from '../../domain/rules/target-figures';
import type { TargetMeasurementView, TargetView, TargetWorkView } from '../../domain/types/project-target.types';

/** The name of a person a target mentions, by user id. */
export type NameOf = (userId: string | null) => TargetPersonDto | null;

export function toWorkDto(w: TargetWorkView, nameOf: NameOf, today: string): TargetWorkDto {
  return { id: w.id, name: w.name, kind: w.kind, ownerUserId: w.ownerUserId ?? '', owner: nameOf(w.ownerUserId), dueOn: w.dueOn, overdue: isOverdue(w.dueOn, w.status, today), status: w.status, contribution: w.contribution, planned: w.planned, achieved: w.achieved, notes: w.notes };
}

export function toRowDto(t: TargetView, works: TargetWorkView[], measurements: TargetMeasurementView[], nameOf: NameOf): TargetRowDto {
  const achieved = achievedOf(t.source, works, measurements);
  return { id: t.id, name: t.name, kind: t.kind, indicator: t.indicator, unit: t.unit, targetValue: t.targetValue, achieved, percent: percentOf(achieved, t.targetValue), source: t.source, ownerUserId: t.ownerUserId, owner: nameOf(t.ownerUserId), periodFrom: t.periodFrom, periodTo: t.periodTo, note: t.note, sharedWithOwner: t.sharedWithOwner, worksCount: works.length };
}

export function toMeasurementDtos(measurements: TargetMeasurementView[], nameOf: NameOf): TargetMeasurementDto[] {
  const latest = latestMeasurement(measurements);
  return [...measurements]
    .sort((a, b) => b.measuredOn.localeCompare(a.measuredOn))
    .map((m) => ({ id: m.id, measuredOn: m.measuredOn, value: m.value, note: m.note, recordedBy: nameOf(m.recordedBy), latest: m.id === latest?.id }));
}

export function toDetailDto(t: TargetView, parts: { works: TargetWorkView[]; measurements: TargetMeasurementView[] }, nameOf: NameOf, today: string): TargetDetailDto {
  const { works, measurements } = parts;
  const direct = works.filter((w) => w.contribution === 'direct');
  return { ...toRowDto(t, works, measurements, nameOf), works: works.map((w) => toWorkDto(w, nameOf, today)), plannedInWorks: direct.reduce((sum, w) => sum + w.planned, 0), measurements: toMeasurementDtos(measurements, nameOf) };
}
