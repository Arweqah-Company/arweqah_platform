import { Injectable } from '@nestjs/common';
import type { ProblemFixOutcome } from '@arweqah-platform/shared';
import { AccessContextService } from '../../../../core/access/application/access-context.service';
import { TicketDirectory } from '../../domain/contracts/ticket-directory.port';
import { ticketComment } from '../../domain/rules/problem-fix.rules';
import type { ProblemFixRunRow } from '../../domain/types/problem-fix.types';
import { STOPPED_COMMENT } from '../messages/problem-fix.messages';
import { viewerOf } from '../policies/ticket-viewer';
import { TicketLifecycleService } from './ticket-lifecycle.service';
import { TicketsService } from './tickets.service';

interface Applied {
  run: ProblemFixRunRow;
  outcome: ProblemFixOutcome;
  /** Already cleaned. */
  comment: string;
  asksToClose: boolean;
}

/** What the ticket gets when a run ends, written as the person who pressed the button (inside what their keys allow). */
@Injectable()
export class ProblemFixTicketOutcome {
  constructor(
    private readonly access: AccessContextService,
    private readonly directory: TicketDirectory,
    private readonly tickets: TicketsService,
    private readonly lifecycle: TicketLifecycleService,
  ) {}

  /** The text and, after a finished fix, the request to close (the text travels with it). Returns why it could not, or null when it did. */
  async apply(done: Applied): Promise<string | null> {
    const { run } = done;
    const ctx = await this.access.forUser(run.startedBy);
    if (!ctx || !ctx.isActive) return 'The person who started the run cannot act on the ticket now';
    const viewer = viewerOf(ctx);
    try {
      if (done.asksToClose) {
        await this.lifecycle.act(viewer, run.ticketId, 'request_close', { message: ticketComment(done.comment || STOPPED_COMMENT.noText, await this.starterName(run)) });
      } else if (done.outcome === 'needs_human' || done.outcome === 'failed') {
        await this.tickets.reply(viewer, run.ticketId, { body: STOPPED_COMMENT.ar, fileIds: [] });
      }
      return null;
    } catch (error) {
      return `The ticket could not be updated: ${error instanceof Error ? error.message : 'unknown error'}`.slice(0, 500);
    }
  }

  private async starterName(run: ProblemFixRunRow): Promise<string> {
    return (await this.directory.people([run.startedBy])).get(run.startedBy)?.name ?? '';
  }
}
