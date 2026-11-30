import type { ProblemFixMode, ProblemFixOutcome, ProblemFixStatus } from '@arweqah-platform/shared';

/** A run as the services read it (plain values, no entity). */
export interface ProblemFixRunRow {
  id: string;
  ticketId: string;
  startedBy: string;
  mode: ProblemFixMode;
  status: ProblemFixStatus;
  githubRunId: number | null;
  devPrNumber: number | null;
  devPrUrl: string | null;
  livePrNumber: number | null;
  livePrUrl: string | null;
  outcome: ProblemFixOutcome | null;
  comment: string | null;
  logEntry: string | null;
  error: string | null;
  startedAt: Date;
  expiresAt: Date;
  finishedAt: Date | null;
}

/** A ticket type as the settings list needs it. */
export interface ProblemFixTypeRow {
  id: string;
  deskId: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
}

/** What a change of a run may write. */
export type ProblemFixRunPatch = Partial<Omit<ProblemFixRunRow, 'id' | 'ticketId' | 'startedBy' | 'startedAt' | 'expiresAt' | 'mode'>>;

/** The ticket facts the fixing needs: its number, text, type and state. */
export interface ProblemFixTicketFacts {
  id: string;
  number: number;
  title: string;
  details: string;
  typeId: string;
  typeNameAr: string;
  typeNameEn: string;
  status: string;
  senderUserId: string;
}
