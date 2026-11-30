import type { AuditEntryDto, AuditQuery, Paginated } from '@arweqah-platform/shared';
import type { ChainCheck } from './audit-chain';
import type { AuditLog } from './audit-log.entity';

export abstract class AuditLogRepository {
  /** Writes the entry at the end of the hash chain (one at a time, so the chain keeps its order). */
  abstract append(entry: Pick<AuditLog, 'actorId' | 'action' | 'entityType' | 'entityId' | 'changes' | 'ip'>): Promise<void>;
  /** Reads the chained entries in the order they were written and checks them; `limit` checks only the latest ones. */
  abstract verify(): Promise<ChainCheck>;
  /** The action of an entry, or null when there is none (to tell «not found» from «protected»). */
  abstract actionOf(id: string): Promise<string | null>;
  /**
   * Deletes the entries for good and records the deletion in the chain, in one transaction: entries that record a deletion or a broken chain are kept;
   * ids that are not entries are ignored. Returns how many were removed and how many of the ticked ones were kept.
   */
  abstract purge(ids: string[], by: { actorId: string; ip: string | null }): Promise<{ deleted: number; kept: number }>;
  abstract search(query: AuditQuery): Promise<Paginated<AuditEntryDto>>;
}
