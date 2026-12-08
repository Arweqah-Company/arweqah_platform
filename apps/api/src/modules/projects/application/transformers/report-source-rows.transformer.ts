import { projectRequestCode, riskGrade, type BudgetLineDto, type DetailCell, type PaymentDto, type PlanRowDto, type ProjectRequestDto } from '@arweqah-platform/shared';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import type { RecordView } from '../../domain/types/project-record.types';
import type { ReportRow } from '../../domain/rules/report-builder';
import type { PersonNameOf } from '../services/project-person-names';

const yes = (flag: boolean): 'yes' | 'no' => (flag ? 'yes' : 'no');
const day = (iso: string): string => todayInRiyadh(new Date(iso));
const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** The plan: a row per item (phases, deliverables, activities), with the name of the phase it sits under. */
export function planRows(rows: PlanRowDto[]): ReportRow[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const phaseOf = (r: PlanRowDto): string => {
    let top = r;
    while (top.parentId && byId.get(top.parentId)) top = byId.get(top.parentId) as PlanRowDto;
    return top.name;
  };
  return rows.map((r) => ({ wbs: r.wbs, name: r.name, phase: phaseOf(r), level: r.level, leaf: yes(r.leaf), assignee: r.assignee?.nameAr ?? null, start: r.start, end: r.end, progress: Math.round(r.progress), status: r.status, milestone: yes(r.milestone), actualStart: r.actualStart, actualEnd: r.actualEnd, bindingDate: r.bindingDate, baselineStart: r.baselineStart, baselineEnd: r.baselineEnd, deviation: r.deviation, conflict: yes(r.conflict), note: text(r.note) }));
}

export function riskRows(records: RecordView[], nameOf: PersonNameOf): ReportRow[] {
  return records.map((r) => {
    const probability = Number(r.data.probability ?? 3);
    const impact = Number(r.data.impact ?? 3);
    return { title: r.title, category: text(r.data.category), probability, impact, severity: r.severity ?? probability * impact, grade: riskGrade(probability, impact), status: r.status ?? 'open', owner: nameOf(r.ownerUserId)?.nameAr ?? null, recordedOn: r.recordedOn, shared: yes(r.sharedWithOwner) };
  });
}

export function decisionRows(records: RecordView[], nameOf: PersonNameOf): ReportRow[] {
  return records.map((r) => ({ title: r.title, status: r.status ?? 'open', owner: nameOf(r.ownerUserId)?.nameAr ?? null, recordedOn: r.recordedOn, shared: yes(r.sharedWithOwner) }));
}

export function lessonRows(records: RecordView[], nameOf: PersonNameOf): ReportRow[] {
  return records.map((r) => ({ title: r.title, category: text(r.data.category), phase: text(r.data.phase), owner: nameOf(r.ownerUserId)?.nameAr ?? null, recordedOn: r.recordedOn }));
}

export function paymentRows(payments: PaymentDto[]): ReportRow[] {
  return payments.map((p) => ({ payment: p.name, percent: p.percent, amount: p.amount, dueOn: p.dueOn, step: p.billing.current, late: yes(p.late) }));
}

export function costRows(lines: BudgetLineDto[]): ReportRow[] {
  return lines.map((l) => ({ code: l.deliverableCode, deliverable: l.deliverableName, item: l.itemName, description: text(l.description), planned: l.planned, spent: l.spent, remaining: l.remaining, expectedOn: l.expectedOn, beneficiary: text(l.beneficiary) }));
}

export function requestRows(requests: ProjectRequestDto[]): ReportRow[] {
  return requests.map((r) => ({ code: projectRequestCode(r.seq), title: r.title, type: r.type, origin: r.origin, priority: r.priority, holder: r.holder ?? 'none', assignee: r.assignee?.nameAr ?? null, createdBy: r.createdBy?.nameAr ?? null, dueAt: day(r.dueAt), createdAt: day(r.createdAt), cancelled: yes(r.cancelled), shared: yes(r.sharedWithOwner), rejected: yes(r.rejectedByOwner) }) as Record<string, DetailCell>);
}
