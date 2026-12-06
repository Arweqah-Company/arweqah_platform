import { Injectable, OnModuleInit } from '@nestjs/common';
import { PROJECT_PORTAL_ACTION_TOPIC } from '@arweqah-platform/shared';
import { MessageBus } from '../../../../core/messaging/application/message-bus';
import { IdempotencyGuard } from '../../../../core/messaging/application/outbox';
import { PortalActionNoticeService, type PortalActionMessage } from '../../application/services/portal-action-notice.service';

const CONSUMER = 'project-portal-action-notice';

/** Reacts to every committed action of the owner party: the team gets a notice with the person's name (once per message, whatever the redelivery). */
@Injectable()
export class PortalActionNoticeConsumer implements OnModuleInit {
  constructor(
    private readonly bus: MessageBus,
    private readonly idempotency: IdempotencyGuard,
    private readonly notice: PortalActionNoticeService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.bus.subscribe<PortalActionMessage>(CONSUMER, PROJECT_PORTAL_ACTION_TOPIC, async (msg) => {
      await this.idempotency.once(CONSUMER, msg.id, () => this.notice.notify(msg.payload));
    });
  }
}
