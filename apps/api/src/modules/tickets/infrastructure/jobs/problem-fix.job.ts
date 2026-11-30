import { Injectable, OnModuleInit } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AppConfig } from '../../../../config/app-config.service';
import { MessageBus } from '../../../../core/messaging/application/message-bus';
import { IdempotencyGuard } from '../../../../core/messaging/application/outbox';
import { TICKET_TOPICS } from '../../application/messages/ticket.messages';
import { ProblemFixService } from '../../application/services/problem-fix.service';

const CONSUMER = 'tickets-problem-fix';

/** Asks GitHub to start a run once its press has committed, and closes runs that never finished. */
@Injectable()
export class ProblemFixJobs implements OnModuleInit {
  constructor(
    private readonly bus: MessageBus,
    private readonly idempotency: IdempotencyGuard,
    private readonly fixes: ProblemFixService,
    private readonly config: AppConfig,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.bus.subscribe<{ runId: string }>(CONSUMER, TICKET_TOPICS.problemFixDispatch, async (msg) => {
      await this.idempotency.once(CONSUMER, msg.id, () => this.fixes.dispatch(msg.payload.runId));
    });
  }

  /** Every 15 minutes; skipped in tests, which call `expireStale` themselves. */
  @Cron('*/15 * * * *')
  async expire(): Promise<void> {
    if (!this.config.isTest) await this.fixes.expireStale();
  }
}
