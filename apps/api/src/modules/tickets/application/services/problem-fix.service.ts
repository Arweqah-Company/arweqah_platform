import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PROBLEM_FIX_ACTIVE_STATUSES, type ProblemFixRunDto, type ProblemFixSettingsDto, type ProblemFixTicketDto } from '@arweqah-platform/shared';
import { Clock } from '../../../../common/application/clock';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { AppConfig } from '../../../../config/app-config.service';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { GithubService } from '../../../../core/integrations/application/services/github.service';
import { Outbox } from '../../../../core/messaging/application/outbox';
import { ProblemFixRepository } from '../../domain/contracts/problem-fix.repository';
import { TicketDirectory } from '../../domain/contracts/ticket-directory.port';
import { ProblemFixActiveError, ProblemFixDailyLimitError, ProblemFixLiveForbiddenError, ProblemFixNotAReportError, ProblemFixOffError, ProblemFixStateError } from '../../domain/errors/problem-fix.errors';
import { expiryOf, isActiveStatus, riyadhDayStart, ticketReason } from '../../domain/rules/problem-fix.rules';
import type { ProblemFixRunRow, ProblemFixTicketFacts } from '../../domain/types/problem-fix.types';
import { TICKET_AUDIT, TICKET_TOPICS } from '../messages/ticket.messages';
import { toRunDto } from '../transformers/problem-fix.transformer';
import { ProblemFixNotifier } from './problem-fix-notifier.service';
import { ProblemFixSettingsService } from './problem-fix-settings.service';

type Reason = ProblemFixTicketDto['reason'];

/** «Solve with Claude»: the owner presses the button on a problem report; the run is recorded and GitHub is asked (through the outbox) to start the workflow. */
@Injectable()
export class ProblemFixService {
  constructor(
    private readonly repo: ProblemFixRepository,
    private readonly settings: ProblemFixSettingsService,
    private readonly github: GithubService,
    private readonly notifier: ProblemFixNotifier,
    private readonly directory: TicketDirectory,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
    private readonly config: AppConfig,
    private readonly events: EventEmitter2,
  ) {}

  /** For the ticket's page: may the button show, why not, the run now active and the earlier ones. */
  async forTicket(ticketId: string): Promise<ProblemFixTicketDto> {
    const ticket = await this.ticket(ticketId);
    const settings = await this.settings.get();
    const runs = await this.repo.runsOf(ticketId);
    const reason = await this.reasonOff(ticket, settings, runs);
    const names = await this.names(runs);
    const active = runs.find((r) => isActiveStatus(r.status));
    return { available: reason === null, reason, mode: this.settings.runMode(settings), active: active ? toRunDto(active, names) : null, runs: runs.map((r) => toRunDto(r, names)) };
  }

  /** For a page of the list: the ids among these tickets that «Solve with Claude» may start on now. The settings are read once and the active runs in one query for the whole page. */
  async fixableAmong(tickets: { id: string; typeId: string; status: string }[]): Promise<Set<string>> {
    const settings = await this.settings.get();
    if (tickets.length === 0 || !settings.enabled || !(await this.github.isReady())) return new Set();
    const candidates = tickets.filter((t) => ticketReason(t, settings.ticketTypeIds, false) === null);
    const busy = new Set(await this.repo.activeTicketIds(candidates.map((t) => t.id)));
    return new Set(candidates.filter((t) => !busy.has(t.id)).map((t) => t.id));
  }

  /** `canLive`: whether the person holds `tickets.fix_live`; a run whose mode (the saved one capped by this server) is «dev and live» needs it (checked first: nothing is recorded for a refused press). */
  async start(ticketId: string, actorId: string, canLive: boolean): Promise<ProblemFixRunDto> {
    const ticket = await this.ticket(ticketId);
    const settings = await this.settings.get();
    const mode = this.settings.runMode(settings);
    if (mode === 'dev_and_live' && !canLive) throw new ProblemFixLiveForbiddenError();
    const reason = await this.reasonOff(ticket, settings, await this.repo.runsOf(ticketId));
    this.assertCanStart(reason);
    const now = this.clock.now();
    if ((await this.repo.countSince(riyadhDayStart(now))) >= settings.maxRunsPerDay) throw new ProblemFixDailyLimitError();
    const run = await this.tx.run(async (tx) => {
      const created = await this.repo.createRun({ ticketId, startedBy: actorId, mode, startedAt: now, expiresAt: expiryOf(now) }, tx);
      if (!created) throw new ProblemFixActiveError();
      await this.outbox.enqueue(TICKET_TOPICS.problemFixDispatch, { runId: created.id }, tx);
      return created;
    });
    this.audit(actorId, TICKET_AUDIT.problemFixStarted, run.id, { ticketId, mode });
    return toRunDto(run, await this.names([run]));
  }

  /** Stops an active run: the platform stops accepting its reports and GitHub is asked to cancel it. A merge that already happened stays. */
  async stop(ticketId: string, runId: string, actorId: string): Promise<ProblemFixRunDto> {
    const run = await this.repo.findRun(runId);
    if (!run || run.ticketId !== ticketId) throw new NotFoundError('ProblemFixRun', runId);
    const stopped = await this.repo.update(runId, { status: 'cancelled', finishedAt: this.clock.now(), error: 'Stopped by the administrator' }, PROBLEM_FIX_ACTIVE_STATUSES);
    if (!stopped) throw new ProblemFixStateError('This run is not active any more');
    const cancelled = run.githubRunId ? (await this.github.cancelRun(run.githubRunId)).ok : null;
    this.audit(actorId, TICKET_AUDIT.problemFixStopped, runId, { githubCancelled: cancelled });
    return toRunDto((await this.repo.findRun(runId)) as ProblemFixRunRow, await this.names([run]));
  }

  /** The consumer of the outbox message: asks GitHub to start the workflow; a refusal ends the run as failed with GitHub's reason. */
  async dispatch(runId: string): Promise<void> {
    const run = await this.repo.findRun(runId);
    if (!run || run.status !== 'queued') return;
    const answer = await this.github.dispatch({ run_id: run.id, platform_url: this.config.get('API_URL') });
    const patch = answer.ok ? { status: 'dispatched' as const } : { status: 'failed' as const, finishedAt: this.clock.now(), error: answer.message ?? 'GitHub did not accept the request' };
    if (await this.repo.update(runId, patch, ['queued'])) this.audit(run.startedBy, TICKET_AUDIT.problemFixDispatched, runId, { ok: answer.ok });
  }

  /** Runs whose time is over are closed as failed (the workflow never answered). */
  async expireStale(): Promise<number> {
    const now = this.clock.now();
    let closed = 0;
    for (const run of await this.repo.expired(now)) {
      if (await this.repo.update(run.id, { status: 'failed', finishedAt: now, error: 'The run did not finish in time' }, PROBLEM_FIX_ACTIVE_STATUSES)) {
        closed += 1;
        await this.notifier.finished(run, 'failed', null);
        this.audit(run.startedBy, TICKET_AUDIT.problemFixExpired, run.id, {});
      }
    }
    return closed;
  }

  private assertCanStart(reason: Reason): void {
    if (reason === 'off' || reason === 'not_configured') throw new ProblemFixOffError();
    if (reason === 'not_a_report' || reason === 'closed') throw new ProblemFixNotAReportError();
    if (reason === 'active') throw new ProblemFixActiveError();
  }

  private async reasonOff(ticket: ProblemFixTicketFacts, settings: ProblemFixSettingsDto, runs: ProblemFixRunRow[]): Promise<Reason> {
    if (!settings.enabled) return 'off';
    if (!(await this.github.isReady())) return 'not_configured';
    return ticketReason(ticket, settings.ticketTypeIds, runs.some((r) => isActiveStatus(r.status)));
  }

  private async ticket(ticketId: string): Promise<ProblemFixTicketFacts> {
    const ticket = await this.repo.ticketFacts(ticketId);
    if (!ticket) throw new NotFoundError('Ticket', ticketId);
    return ticket;
  }

  private async names(runs: ProblemFixRunRow[]): Promise<Map<string, string>> {
    const people = await this.directory.people([...new Set(runs.map((r) => r.startedBy))]);
    return new Map([...people].map(([id, p]) => [id, p.name]));
  }

  private audit(actorId: string, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'problem_fix_run', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
