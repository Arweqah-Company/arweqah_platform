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

/** What a deletion records for one run of deleted entries: the survivor before the run (`from`) and the last deleted entry (`to`), which the entry after the run (or an earlier record, when that entry is deleted later) still points at. */
export interface ChainBridge {
  from: string;
  to: string;
}

/** A row about to be deleted. */
export interface DoomedRow {
  hash: string;
  prevHash: string | null;
}

/** One bridge per run of deleted entries (entries that follow each other in the chain); a run that starts the chain needs none (the first entry is exempt). Every run gets one, also a run nothing follows yet: a later deletion may need to join it. */
export function purgeBridges(doomed: DoomedRow[]): ChainBridge[] {
  const hashes = new Set(doomed.map((d) => d.hash));
  const next = new Map(doomed.filter((d) => d.prevHash !== null).map((d) => [d.prevHash as string, d]));
  const bridges: ChainBridge[] = [];
  for (const start of doomed.filter((d) => d.prevHash !== null && !hashes.has(d.prevHash))) {
    let last = start;
    for (let step = next.get(last.hash); step !== undefined && step !== last; step = next.get(last.hash)) last = step;
    bridges.push({ from: start.prevHash as string, to: last.hash });
  }
  return bridges;
}

interface Bridges {
  /** from → the hashes a recorded deletion lets an entry point at instead of the entry before it. */
  byFrom: Map<string, Set<string>>;
  /** Hashes named by the first form of the record (a list of hashes with no start): kept so deletions already recorded still verify. */
  legacy: Set<string>;
}

/** Everything the deletion records of the chain itself say (a record that was changed no longer hashes right, so it is found on its own row). */
export function recordedBridges(rows: ChainedEntry[]): Bridges {
  const byFrom = new Map<string, Set<string>>();
  const legacy = new Set<string>();
  for (const r of rows.filter((x) => x.action === PURGE_ACTION)) {
    for (const link of Array.isArray(r.changes?.links) ? (r.changes.links as unknown[]) : []) {
      if (typeof link === 'string') legacy.add(link);
      else if (isBridge(link)) byFrom.set(link.from, (byFrom.get(link.from) ?? new Set<string>()).add(link.to));
    }
  }
  return { byFrom, legacy };
}

function isBridge(value: unknown): value is ChainBridge {
  const v = value as Partial<ChainBridge> | null;
  return typeof v === 'object' && v !== null && typeof v.from === 'string' && typeof v.to === 'string';
}

/** Whether `target` can be reached from `start` through the bridges, one deletion after another (a later deletion may remove an entry an earlier one bridged to). */
function reaches(byFrom: Map<string, Set<string>>, start: string, target: string): boolean {
  const seen = new Set<string>([start]);
  for (const queue = [start]; queue.length > 0; ) {
    for (const to of byFrom.get(queue.pop() as string) ?? []) {
      if (to === target) return true;
      if (!seen.has(to)) { seen.add(to); queue.push(to); }
    }
  }
  return false;
}

/**
 * Checks rows in order: each must point at the hash before it (or at an entry a recorded deletion removed AFTER the previous survivor: the record
 * ties both ends of the gap) and hash to what it says. The first row only has to hash right (it starts the chain).
 */
export function verifyChain(rows: (ChainedEntry & { seq: string; prevHash: string | null; hash: string })[]): ChainCheck {
  let previous: string | null = null;
  const { byFrom, legacy } = recordedBridges(rows);
  for (const [index, row] of rows.entries()) {
    const bridged = row.prevHash !== null && (legacy.has(row.prevHash) || (previous !== null && reaches(byFrom, previous, row.prevHash)));
    const linked = index === 0 || row.prevHash === previous || bridged;
    if (!linked || chainHash(row.prevHash, row) !== row.hash) return { checked: index, ok: false, brokenAtSeq: row.seq };
    previous = row.hash;
  }
  return { checked: rows.length, ok: true, brokenAtSeq: null };
}
