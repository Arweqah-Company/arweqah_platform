import { computeReportStatus, type ReportDeliverableDto, type ReportFiguresDto, type ReportRiskDto, type ReportThresholds } from '@arweqah-platform/shared';

/** A top row of the plan (a deliverable) with what the figures need. */
export interface FigureDeliverable {
  code: string;
  name: string;
  progress: number;
  start: string | null;
  end: string | null;
}
export interface FigureRisk { id: string; title: string; severity: number; grade: 'high' | 'medium' | 'low'; shared: boolean }

const day = (iso: string): number => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;

/** How much of a deliverable's span has passed by `today`, 0–100 (a deliverable with no dates counts as not due). */
export function plannedOf(d: Pick<FigureDeliverable, 'start' | 'end'>, today: string): number {
  if (!d.start || !d.end) return 0;
  const span = day(d.end) - day(d.start) + 1;
  const passed = day(today) - day(d.start) + 1;
  return Math.round(Math.min(100, Math.max(0, (passed / span) * 100)));
}

const average = (xs: number[]): number => (xs.length === 0 ? 0 : Math.round(xs.reduce((a, x) => a + x, 0) / xs.length));

const lateOf = (d: FigureDeliverable, today: string): ReportDeliverableDto | null =>
  d.end && d.end < today && d.progress < 100 ? { code: d.code, name: d.name, progress: Math.round(d.progress), end: d.end, daysLate: day(today) - day(d.end) } : null;

/** The figures of a status report as of `today`: progress against plan, the late deliverables (the three latest first), the top risks and the status they suggest. */
export function reportFigures(input: { deliverables: FigureDeliverable[]; risks: FigureRisk[]; today: string; thresholds: ReportThresholds }): ReportFiguresDto {
  const { deliverables, today } = input;
  const progress = average(deliverables.map((d) => d.progress));
  const planned = average(deliverables.map((d) => plannedOf(d, today)));
  const late = deliverables.map((d) => lateOf(d, today)).filter((d): d is ReportDeliverableDto => d !== null).sort((a, b) => b.daysLate - a.daysLate);
  const gap = Math.max(0, planned - progress);
  const lateShare = deliverables.length === 0 ? 0 : Math.round((late.length / deliverables.length) * 100);
  const top = (xs: FigureRisk[]): ReportRiskDto[] => [...xs].sort((a, b) => b.severity - a.severity).slice(0, 3).map(({ id, title, grade, severity }) => ({ id, title, grade, severity }));
  return {
    computedStatus: computeReportStatus(gap, lateShare, input.thresholds), gap, lateShare, progress, planned,
    deliverables: deliverables.length, done: deliverables.filter((d) => d.progress >= 100).length,
    inProgress: deliverables.filter((d) => d.progress > 0 && d.progress < 100).length,
    late: late.slice(0, 3), lateCount: late.length, risks: top(input.risks), sharedRisks: top(input.risks.filter((r) => r.shared)),
  };
}
