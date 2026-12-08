import { projectRequestCode, type ReportAskDto, type ReportExtrasDto, type ReportOptionalSection } from '@arweqah-platform/shared';
import { holderOf } from './request-flow';
import type { ChangeView } from '../types/project-change.types';
import type { RecordView } from '../types/project-record.types';
import type { RequestView } from '../types/project-request.types';

const LESSON_LIMIT = 10;

/** The requests the owner party holds now, soonest due first: open ones only (a closed or cancelled request asks for nothing). */
export function reportAsks(requests: RequestView[]): ReportAskDto[] {
  return requests
    .filter((r) => holderOf(r) === 'owner')
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
    .map((r) => ({ code: projectRequestCode(r.seq), title: r.title, dueAt: r.dueAt.toISOString().slice(0, 10), shared: r.sharedWithOwner }));
}

interface PaymentsPage { contractValue: number | null; collected: number | null; payments: { name: string; percent: number; amount: number | null; dueOn: string | null; late: boolean }[] }

export const paymentsExtra = (page: PaymentsPage): NonNullable<ReportExtrasDto['payments']> => ({
  contractValue: page.contractValue,
  collected: page.collected,
  rows: page.payments.map((p) => ({ name: p.name, percent: p.percent, amount: p.amount, dueOn: p.dueOn, late: p.late })),
});

export const changesExtra = (changes: ChangeView[]): NonNullable<ReportExtrasDto['changes']> => ({
  rows: changes.filter((c) => c.status !== 'draft').map((c) => ({ seq: c.seq, title: c.title, status: c.status, valueImpact: c.valueImpact, durationImpact: c.durationImpact })),
});

export const lessonsExtra = (lessons: RecordView[]): NonNullable<ReportExtrasDto['lessons']> => ({
  rows: lessons.slice(0, LESSON_LIMIT).map((l) => ({ title: l.title, category: String(l.data.category ?? '') })),
});

/** Only the data of the sections a copy shows: the rest is dropped, so a copy never carries what it does not display. */
export function keepExtras(extras: ReportExtrasDto | undefined, shown: readonly ReportOptionalSection[]): ReportExtrasDto {
  const all = extras ?? {};
  return {
    ...(shown.includes('payments') && all.payments ? { payments: all.payments } : {}),
    ...(shown.includes('costs') && all.costs ? { costs: all.costs } : {}),
    ...(shown.includes('changes') && all.changes ? { changes: all.changes } : {}),
    ...(shown.includes('lessons') && all.lessons ? { lessons: all.lessons } : {}),
  };
}
