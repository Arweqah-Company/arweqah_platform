import type { TransactionContext } from '../../../../common/domain/transaction-context';

export interface NewRating {
  ticketId: string;
  raterUserId: string;
  ratedUserId: string | null;
  deskId: string;
  stars: number;
}

/** A ticket's stars with the average of everything rated for the same person (or the same department when no person). */
export interface RatingSummary {
  stars: number;
  ratedUserId: string | null;
  ratedUserName: string | null;
  average: number;
  count: number;
}

/** Port to the stars senders give when they confirm a closing (FR-251). */
export abstract class TicketRatingRepository {
  /** Saves the stars of a ticket; a second rating of the same ticket is ignored (one per ticket). Says whether this one was stored. */
  abstract save(rating: NewRating, tx: TransactionContext): Promise<boolean>;
  /** The ticket's stars and the average they belong to, or null when it has none. */
  abstract summary(ticketId: string): Promise<RatingSummary | null>;
}
