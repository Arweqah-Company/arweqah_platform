import { Injectable, OnModuleInit } from '@nestjs/common';
import { PROJECT_OWNER_UPDATE_TOPIC, type OwnerUpdateMessage } from '@arweqah-platform/shared';
import { MessageBus } from '../../../../core/messaging/application/message-bus';
import { IdempotencyGuard } from '../../../../core/messaging/application/outbox';
import { OwnerUpdateMailService } from '../../application/services/owner-update-mail.service';

const CONSUMER = 'project-owner-update-mail';

/** Sends the owner party's update e-mail for every committed team action on a shared request (once per message, whatever the redelivery). */
@Injectable()
export class OwnerUpdateMailConsumer implements OnModuleInit {
  constructor(
    private readonly bus: MessageBus,
    private readonly idempotency: IdempotencyGuard,
    private readonly mail: OwnerUpdateMailService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.bus.subscribe<OwnerUpdateMessage>(CONSUMER, PROJECT_OWNER_UPDATE_TOPIC, async (msg) => {
      await this.idempotency.once(CONSUMER, msg.id, () => this.mail.send(msg.payload));
    });
  }
}
