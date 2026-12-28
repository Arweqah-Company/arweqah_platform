import type { DeskFigureRows, FiguresFilter, RatingRow, TicketRow } from '../types/ticket.types';

export abstract class TicketFiguresRepository {
  /** The figures of these desks added together (one id = one desk), of one assignee when asked. */
  abstract deskFigures(filter: FiguresFilter, since: Date): Promise<DeskFigureRows>;
  /** Who is assigned to a ticket of these desks. */
  abstract assignees(deskIds: string[]): Promise<{ id: string; name: string }[]>;
  /** Not closed and overdue or stale, never personal ones (the manager does not see those). */
  abstract needsAttention(filter: FiguresFilter, today: string, now: Date): Promise<TicketRow[]>;
  /** Stars of the tickets closed since then, per desk and assignee (personal tickets counted). */
  abstract ratings(filter: FiguresFilter, since: Date): Promise<RatingRow[]>;
  /** Minutes logged since that day on the tasks of these tickets (of one person when asked). */
  abstract taskMinutes(filter: FiguresFilter, sinceDay: string): Promise<number>;
  /** A person's tickets that are open or moved since then; never personal ones. */
  abstract personTickets(filter: FiguresFilter, since: Date): Promise<TicketRow[]>;
}
