import { createHash } from 'node:crypto';
import { AUDIT_PROTECTED_ACTIONS, AUDIT_PURGE_ACTION } from '@arweqah-platform/shared';

/** The entry that records a deletion, and the entries nobody may delete (shared with the screen, which shows no delete button on them). */
export const PURGE_ACTION = AUDIT_PURGE_ACTION;
export const PROTECTED_ACTIONS = AUDIT_PROTECTED_ACTIONS;

/** The parts of an entry that its hash covers. */
export interface ChainedEntry {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  changes: Record<string, unknown> | null;
  ip: string | null;
  createdAt: Date;
}

/** JSON with the keys of every object sorted, so the same data always gives the same text (a jsonb column does not keep the order it was given). */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

/** The hash of an entry given the hash of the one before it: changing, removing or reordering any earlier entry changes every hash after it. */
export function chainHash(previous: string | null, entry: ChainedEntry): string {
  const body = canonicalJson([previous ?? '', entry.id, entry.actorId, entry.action, entry.entityType, entry.entityId, entry.changes, entry.ip, entry.createdAt.toISOString()]);
  return createHash('sha256').update(body).digest('hex');
}

export interface ChainCheck {
  /** Entries that carry a hash and were checked. */
  checked: number;
  ok: boolean;
  /** The position (seq) of the first entry that does not match, or null. */
  brokenAtSeq: string | null;
}

/** The hashes a deletion left behind: an entry may point at one of them instead of at the entry before it (the entries between were deleted on purpose and the deletion is itself in the chain). */
export function deletedLinks(rows: ChainedEntry[]): Set<string> {
  const links = rows.filter((r) => r.action === PURGE_ACTION).flatMap((r) => (Array.isArray(r.changes?.links) ? (r.changes.links as unknown[]) : []));
  return new Set(links.filter((l): l is string => typeof l === 'string'));
}

/**
 * Checks rows in order: each must point at the hash before it (or at the hash of an entry a recorded deletion removed) and hash to what it says.
 * The first row only has to hash right (it starts the chain).
 */
export function verifyChain(rows: (ChainedEntry & { seq: string; prevHash: string | null; hash: string })[]): ChainCheck {
  let previous: string | null = null;
  const deleted = deletedLinks(rows);
  for (const [index, row] of rows.entries()) {
    const linked = index === 0 || row.prevHash === previous || (row.prevHash !== null && deleted.has(row.prevHash));
    if (!linked || chainHash(row.prevHash, row) !== row.hash) return { checked: index, ok: false, brokenAtSeq: row.seq };
    previous = row.hash;
  }
  return { checked: rows.length, ok: true, brokenAtSeq: null };
}
