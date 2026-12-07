import { riskGrade, type BudgetLineDto, type DetailCell, type DetailedReportDto, type PaymentDto } from '@arweqah-platform/shared';
import { plannedOf, type FigureDeliverable } from '../../domain/rules/report-figures';
import type { RecordView } from '../../domain/types/project-record.types';

type Row = Record<string, DetailCell>;

const sum = (rows: Row[], id: string): number => rows.reduce((a, r) => a + Number(r[id] ?? 0), 0);
const days = (iso: string): number => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;

/** One row per deliverable: how far it is against how far it should be, and the days it is late. */
export function statusDetail(deliverables: FigureDeliverable[], today: string): DetailedReportDto {
  const rows: Row[] = deliverables.map((d) => ({ code: d.code, deliverable: d.name, progress: Math.round(d.progress), planned: plannedOf(d, today), start: d.start, end: d.end, daysLate: d.end && d.end < today && d.progress < 100 ? days(today) - days(d.end) : 0 }));
  return { type: 'status', columns: ['code', 'deliverable', 'progress', 'planned', 'start', 'end', 'daysLate'], rows, totals: null };
}

/** Every risk of the project, the highest first, open and closed. */
export function risksDetail(risks: RecordView[]): DetailedReportDto {
  const rows: Row[] = risks.map((r) => ({ title: r.title, category: String(r.data.category ?? ''), probability: Number(r.data.probability ?? 0), impact: Number(r.data.impact ?? 0), severity: r.severity ?? 0, grade: riskGrade(Number(r.data.probability ?? 3), Number(r.data.impact ?? 3)), status: r.status ?? 'open', shared: r.sharedWithOwner ? 'yes' : 'no' })).sort((a, b) => Number(b.severity) - Number(a.severity));
  return { type: 'risks', columns: ['title', 'category', 'probability', 'impact', 'severity', 'grade', 'status', 'shared'], rows, totals: null };
}

/** The payments with their share, amount, due date and the step of the billing path they are at. */
export function paymentsDetail(payments: PaymentDto[]): DetailedReportDto {
  const rows: Row[] = payments.map((p) => ({ payment: p.name, percent: p.percent, amount: p.amount, dueOn: p.dueOn, step: p.billing.current, late: p.late ? 'yes' : 'no' }));
  return { type: 'payments', columns: ['payment', 'percent', 'amount', 'dueOn', 'step', 'late'], rows, totals: { payment: null, percent: sum(rows, 'percent'), amount: rows.some((r) => r.amount === null) ? null : sum(rows, 'amount'), dueOn: null, step: null, late: null } };
}

/** The budget lines with what is planned, spent and left, and their total. */
export function costsDetail(lines: BudgetLineDto[]): DetailedReportDto {
  const rows: Row[] = lines.map((l) => ({ code: l.deliverableCode, deliverable: l.deliverableName, item: l.itemName, planned: l.planned, spent: l.spent, remaining: l.remaining }));
  return { type: 'costs', columns: ['code', 'deliverable', 'item', 'planned', 'spent', 'remaining'], rows, totals: { code: null, deliverable: null, item: null, planned: sum(rows, 'planned'), spent: sum(rows, 'spent'), remaining: sum(rows, 'remaining') } };
}
