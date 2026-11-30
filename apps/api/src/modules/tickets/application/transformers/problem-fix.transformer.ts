import type { ProblemFixRunDto } from '@arweqah-platform/shared';
import type { ProblemFixRunRow } from '../../domain/types/problem-fix.types';

/** A run as the screen reads it; the starter's name comes from the directory. */
export function toRunDto(row: ProblemFixRunRow, names: Map<string, string>): ProblemFixRunDto {
  return {
    id: row.id,
    ticketId: row.ticketId,
    mode: row.mode,
    status: row.status,
    startedById: row.startedBy,
    startedByName: names.get(row.startedBy) ?? '',
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
    devPrNumber: row.devPrNumber,
    devPrUrl: row.devPrUrl,
    livePrNumber: row.livePrNumber,
    livePrUrl: row.livePrUrl,
    outcome: row.outcome,
    comment: row.comment,
    logEntry: row.logEntry,
    error: row.error,
  };
}
