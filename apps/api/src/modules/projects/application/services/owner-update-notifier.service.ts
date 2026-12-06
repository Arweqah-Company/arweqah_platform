import { Injectable } from '@nestjs/common';
import { PROJECT_OWNER_UPDATE_TOPIC, type OwnerUpdateKind, type OwnerUpdateMessage } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { Outbox } from '../../../../core/messaging/application/outbox';
import { ProjectOwnerLinkRepository } from '../../domain/contracts/project-owner-link.repository';

/** What the team does on a request the owner party can see is put on the bus, inside the same transaction, for the update e-mail: only while the project's link is active and has «notify by e-mail» on (nothing is queued otherwise). */
@Injectable()
export class OwnerUpdateNotifier {
  constructor(
    private readonly links: ProjectOwnerLinkRepository,
    private readonly outbox: Outbox,
  ) {}

  async queue(update: { projectId: string; requestId: string; kind: OwnerUpdateKind; shared: boolean }, tx: TransactionContext): Promise<void> {
    if (!update.shared) return;
    const link = await this.links.find(update.projectId);
    if (!link || link.status !== 'active' || !link.notifyEmail || link.expiresAt <= new Date()) return;
    const message: OwnerUpdateMessage = { projectId: update.projectId, requestId: update.requestId, kind: update.kind };
    await this.outbox.enqueue(PROJECT_OWNER_UPDATE_TOPIC, message, tx);
  }
}
