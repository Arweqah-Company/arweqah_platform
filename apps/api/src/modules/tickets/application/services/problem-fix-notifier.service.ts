import { Injectable, Logger } from '@nestjs/common';
import { CorePermission, formatTicketNumber, type ProblemFixOutcome, type ProblemFixStatus } from '@arweqah-platform/shared';
import { PermissionHoldersService } from '../../../../core/access/application/permission-holders.service';
import { NotificationsService } from '../../../../core/notifications/application/notifications.service';
import { ProblemFixRepository } from '../../domain/contracts/problem-fix.repository';
import type { ProblemFixRunRow } from '../../domain/types/problem-fix.types';
import { solvedNotice, stoppedNotice, warningNotice, type FixNoticeText } from '../messages/problem-fix.messages';

/** Tells the people who hold the key of the automatic fix (and whoever pressed the button) how a run ended, with a link to the ticket. */
@Injectable()
export class ProblemFixNotifier {
  private readonly logger = new Logger(ProblemFixNotifier.name);

  constructor(
    private readonly holders: PermissionHoldersService,
    private readonly notifications: NotificationsService,
    private readonly repo: ProblemFixRepository,
  ) {}

  /** Never throws: a notice that fails must not undo the result of the run. Stopping by the button tells nobody (who stopped it knows). */
  async finished(run: ProblemFixRunRow, status: ProblemFixStatus, outcome: ProblemFixOutcome | null): Promise<void> {
    if (status === 'cancelled') return;
    try {
      const ticket = await this.repo.ticketFacts(run.ticketId);
      if (!ticket) return;
      const text = this.text({ number: formatTicketNumber(ticket.number), title: ticket.title }, run, status, outcome);
      const userIds = [...new Set([run.startedBy, ...(await this.holders.holdersOf(CorePermission.TicketsFixWithClaudeView))])];
      await this.notifications.notify({ userIds, ...text, link: `/tickets/${run.ticketId}` });
    } catch (error) {
      this.logger.warn(`Notice of the fix run ${run.id} failed: ${(error as Error).message}`);
    }
  }

  private text(ticket: { number: string; title: string }, run: ProblemFixRunRow, status: ProblemFixStatus, outcome: ProblemFixOutcome | null): FixNoticeText {
    if (status === 'completed') return solvedNotice(ticket, run.mode, outcome === 'no_code');
    return status === 'completed_with_warning' ? warningNotice(ticket) : stoppedNotice(ticket);
  }
}
