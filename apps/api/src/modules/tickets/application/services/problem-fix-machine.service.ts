import { Injectable, UnauthorizedException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MAX_FIX_COMMENT, PROBLEM_FIX_ACTIVE_STATUSES, PROBLEM_FIX_BRIEF_COMMENTS, type ProblemFixAckDto, type ProblemFixBriefDto, type ProblemFixProgressInput, type ProblemFixResultInput, type ProblemFixStage } from '@arweqah-platform/shared';
import { Clock } from '../../../../common/application/clock';
import { BusinessRuleError } from '../../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { GithubService } from '../../../../core/integrations/application/services/github.service';
import { ProblemReportRepository } from '../../domain/contracts/problem-report.repository';
import { ProblemFixRepository } from '../../domain/contracts/problem-fix.repository';
import { ProblemFixStateError } from '../../domain/errors/problem-fix.errors';
import { asksToClose, canAdvance, cleanComment, finalStatus, isActiveStatus, stageAllowed, tokenMatches } from '../../domain/rules/problem-fix.rules';
import type { ProblemFixRunPatch, ProblemFixRunRow } from '../../domain/types/problem-fix.types';
import { TICKET_AUDIT } from '../messages/ticket.messages';
import { ProblemFixNotifier } from './problem-fix-notifier.service';
import { ProblemFixSettingsService } from './problem-fix-settings.service';
import { ProblemFixTicketOutcome } from './problem-fix-ticket-outcome.service';

const DEV_STAGES: ProblemFixStage[] = ['dev_pr_open', 'dev_merged'];

/** What the workflow on GitHub asks and says: its brief, its progress and its last word. The workflow proves itself with a token made from the shared secret and the run's number, never with a session. */
@Injectable()
export class ProblemFixMachineService {
  constructor(
    private readonly repo: ProblemFixRepository,
    private readonly settings: ProblemFixSettingsService,
    private readonly github: GithubService,
    private readonly reports: ProblemReportRepository,
    private readonly outcome: ProblemFixTicketOutcome,
    private readonly notifier: ProblemFixNotifier,
    private readonly clock: Clock,
    private readonly events: EventEmitter2,
  ) {}

  async brief(runId: string, token: string | undefined): Promise<ProblemFixBriefDto> {
    const run = await this.authorize(runId, token);
    if (!isActiveStatus(run.status)) throw new ProblemFixStateError('This run is not active any more');
    const ticket = await this.repo.ticketFacts(run.ticketId);
    if (!ticket) throw new ProblemFixStateError('The ticket does not exist any more');
    const s = await this.settings.get();
    const isReport = ticket.typeId === (await this.reports.settings()).ticketTypeId;
    const comments = await this.repo.recentReplies(ticket.id, PROBLEM_FIX_BRIEF_COMMENTS.count, PROBLEM_FIX_BRIEF_COMMENTS.length);
    return { runId, ticketNumber: ticket.number, title: ticket.title, details: ticket.details, mode: run.mode, maxFiles: s.maxFiles, maxLines: s.maxLines, ticketType: `${ticket.typeNameAr} / ${ticket.typeNameEn}`, isReport, comments };
  }

  async progress(runId: string, token: string | undefined, input: ProblemFixProgressInput): Promise<ProblemFixAckDto> {
    const run = await this.authorize(runId, token);
    if (!isActiveStatus(run.status)) return { continue: false };
    if (!stageAllowed(run.mode, input.stage)) throw new ProblemFixStateError(`The stage ${input.stage} is not allowed in the mode ${run.mode}`);
    if (!canAdvance(run.status, input.stage)) throw new ProblemFixStateError('A report never goes back to an earlier stage');
    const done = await this.repo.update(runId, this.stagePatch(input), PROBLEM_FIX_ACTIVE_STATUSES);
    if (!done) return { continue: false };
    this.audit(run.startedBy, TICKET_AUDIT.problemFixStage, runId, { stage: input.stage, pr: input.prNumber ?? null });
    return { continue: true };
  }

  /** The last word: claimed once; then the ticket gets the answer and, after a finished fix, the request to close. */
  async result(runId: string, token: string | undefined, input: ProblemFixResultInput): Promise<void> {
    const run = await this.authorize(runId, token);
    if (input.outcome === 'code_fix' && !input.devPrNumber) throw new BusinessRuleError('A code fix names its pull request');
    const status = finalStatus(input);
    const comment = cleanComment(input.comment, MAX_FIX_COMMENT);
    const claimed = await this.repo.update(runId, this.resultPatch(input, status, comment), PROBLEM_FIX_ACTIVE_STATUSES);
    if (!claimed) throw new ProblemFixStateError('This run already has its result');
    const warning = await this.outcome.apply({ run, outcome: input.outcome, comment, asksToClose: asksToClose(status, input.outcome) });
    if (warning) await this.repo.update(runId, { status: 'completed_with_warning', error: warning }, ['completed']);
    await this.notifier.finished(run, warning ? 'completed_with_warning' : status, input.outcome);
    this.audit(run.startedBy, TICKET_AUDIT.problemFixFinished, runId, { status, outcome: input.outcome, warning: warning !== null });
  }

  /** Whoever proves it holds the secret, for a run that exists and has not run out; anything else is the same plain 401. */
  private async authorize(runId: string, token: string | undefined): Promise<ProblemFixRunRow> {
    const secret = await this.github.callbackSecret();
    const run = secret ? await this.repo.findRun(runId) : null;
    if (!secret || !run || !tokenMatches(secret, runId, token) || (isActiveStatus(run.status) && run.expiresAt <= this.clock.now())) throw new UnauthorizedException();
    return run;
  }

  private stagePatch(input: ProblemFixProgressInput): ProblemFixRunPatch {
    const patch: ProblemFixRunPatch = { status: input.stage };
    if (input.githubRunId) patch.githubRunId = input.githubRunId;
    if (input.prNumber && input.prUrl) Object.assign(patch, DEV_STAGES.includes(input.stage) ? { devPrNumber: input.prNumber, devPrUrl: input.prUrl } : { livePrNumber: input.prNumber, livePrUrl: input.prUrl });
    return patch;
  }

  private resultPatch(input: ProblemFixResultInput, status: ProblemFixRunRow['status'], comment: string): ProblemFixRunPatch {
    return {
      status,
      outcome: input.outcome,
      comment: comment || null,
      logEntry: input.logEntry ?? null,
      error: input.error ?? null,
      finishedAt: this.clock.now(),
      ...(input.devPrNumber && input.devPrUrl ? { devPrNumber: input.devPrNumber, devPrUrl: input.devPrUrl } : {}),
      ...(input.livePrNumber && input.livePrUrl ? { livePrNumber: input.livePrNumber, livePrUrl: input.livePrUrl } : {}),
    };
  }

  private audit(actorId: string, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'problem_fix_run', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
