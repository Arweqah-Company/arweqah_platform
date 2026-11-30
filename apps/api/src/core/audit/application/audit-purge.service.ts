import { Injectable } from '@nestjs/common';
import type { DeleteAuditEntriesResultDto } from '@arweqah-platform/shared';
import { PROTECTED_ACTIONS } from '../domain/audit-chain';
import { AuditLogRepository } from '../domain/audit-log.repository';
import { AuditEntryNotFoundError, AuditEntryProtectedError } from '../domain/audit.errors';
import { requestOrigin } from './request-origin';

/**
 * Deleting entries of the audit log for good (FR-246). The log is append-only and hash-chained; a deletion done here is the one way through: the
 * entries go in one transaction that also writes the `audit.entries_purged` entry (who, how many, which period, and the hashes the chain must still
 * accept), so the integrity check stays whole and a deletion cannot be hidden. The records of deletions and of a broken chain cannot be deleted.
 */
@Injectable()
export class AuditPurgeService {
  constructor(private readonly logs: AuditLogRepository) {}

  /** One entry: 404 when it is not there, 422 when it is one of the protected kinds. */
  async deleteOne(id: string, actorId: string): Promise<void> {
    const action = await this.logs.actionOf(id);
    if (action === null) throw new AuditEntryNotFoundError();
    if (PROTECTED_ACTIONS.includes(action)) throw new AuditEntryProtectedError();
    await this.deleteMany([id], actorId);
  }

  /** The ticked entries: the protected ones are kept (and counted), ids that are not entries are ignored. */
  deleteMany(ids: string[], actorId: string): Promise<DeleteAuditEntriesResultDto> {
    return this.logs.purge([...new Set(ids)], { actorId, ip: requestOrigin.getStore()?.ip ?? null });
  }
}
