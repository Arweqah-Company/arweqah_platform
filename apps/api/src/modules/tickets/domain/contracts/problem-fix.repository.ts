import type { ProblemFixSettingsDto } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { ProblemFixRunPatch, ProblemFixRunRow, ProblemFixTicketFacts } from '../types/problem-fix.types';

/** Port to the settings and the runs of the automatic fixing. */
export abstract class ProblemFixRepository {
  abstract settings(): Promise<ProblemFixSettingsDto>;
  abstract saveSettings(values: ProblemFixSettingsDto, updatedBy: string): Promise<void>;

  /** Null when the ticket already has an active run (the partial unique index said no). */
  abstract createRun(values: Pick<ProblemFixRunRow, 'ticketId' | 'startedBy' | 'mode' | 'startedAt' | 'expiresAt'>, tx: TransactionContext): Promise<ProblemFixRunRow | null>;
  abstract findRun(id: string): Promise<ProblemFixRunRow | null>;
  abstract runsOf(ticketId: string): Promise<ProblemFixRunRow[]>;
  /** Runs begun since the moment (every ticket), for the daily limit. */
  abstract countSince(since: Date): Promise<number>;
  /** Changes a run only while its status is one of `onlyIn` (a conditional update); false when it was not. */
  abstract update(id: string, patch: ProblemFixRunPatch, onlyIn: readonly string[] | null, tx?: TransactionContext): Promise<boolean>;
  /** Which of these tickets have an active run (one set-based lookup for a whole page of the list). */
  abstract activeTicketIds(ticketIds: string[]): Promise<string[]>;
  /** Active runs whose time is over. */
  abstract expired(now: Date): Promise<ProblemFixRunRow[]>;

  /** The ticket's own facts, or null when it does not exist (deleted tickets included). */
  abstract ticketFacts(ticketId: string): Promise<ProblemFixTicketFacts | null>;
}
