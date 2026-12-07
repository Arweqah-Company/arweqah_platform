import type { ChangeStatus } from '@arweqah-platform/shared';

const round = (n: number) => Math.round(n * 100) / 100;

/** The sum of the value impacts of the approved change requests: what moves the contract value. */
export const approvedImpact = (changes: { status: ChangeStatus; valueImpact: number }[]): number => round(changes.filter((c) => c.status === 'approved').reduce((n, c) => n + c.valueImpact, 0));

/** The months between two dates, rounded (the contract's duration shown beside its end date). */
export function monthsBetween(start: string | null, end: string | null): number | null {
  if (!start || !end) return null;
  const days = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000;
  return days < 0 ? null : Math.max(1, Math.round((days + 1) / 30.4375));
}

/** What a change request in each status may still do: only a draft is edited, sent or deleted; only a sent one is approved or rejected. */
export const CHANGE_ALLOWS = { edit: ['draft'], send: ['draft'], delete: ['draft'], approve: ['sent'], reject: ['sent'], cancel: ['draft', 'sent', 'approved'], addendum: ['draft', 'sent', 'approved'] } as const satisfies Record<string, readonly ChangeStatus[]>;
export const allows = (action: keyof typeof CHANGE_ALLOWS, status: ChangeStatus): boolean => (CHANGE_ALLOWS[action] as readonly ChangeStatus[]).includes(status);
