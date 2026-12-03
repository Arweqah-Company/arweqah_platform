import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { TicketRatingRepository, type NewRating, type RatingSummary } from '../../domain/contracts/ticket-rating.repository';
import { TicketRating } from '../../domain/entities/ticket-rating.entity';

@Injectable()
export class TypeOrmTicketRatingRepository extends TicketRatingRepository {
  constructor(private readonly ds: DataSource) {
    super();
  }

  async save(rating: NewRating, tx: TransactionContext): Promise<boolean> {
    const result = await managerOf(tx, this.ds.manager).getRepository(TicketRating).createQueryBuilder().insert().values(rating).orIgnore().returning('id').execute();
    return result.raw.length > 0;
  }

  /** The average is a set-based aggregate over every rating of the same person (or of the department's unassigned ones), so it is raw SQL. */
  async summary(ticketId: string): Promise<RatingSummary | null> {
    const rows: RatingSummary[] = await this.ds.query(
      `SELECT r.stars, r.rated_user_id AS "ratedUserId", COALESCE(e.full_name, u.name) AS "ratedUserName",
              ROUND(AVG(o.stars)::numeric, 1)::float AS average, COUNT(o.id)::int AS count
       FROM ticket_ratings r
       JOIN ticket_ratings o ON (r.rated_user_id IS NOT NULL AND o.rated_user_id = r.rated_user_id) OR (r.rated_user_id IS NULL AND o.rated_user_id IS NULL AND o.desk_id = r.desk_id)
       LEFT JOIN users u ON u.id = r.rated_user_id LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       WHERE r.ticket_id = $1 GROUP BY r.id, e.full_name, u.name`,
      [ticketId],
    );
    return rows[0] ?? null;
  }
}
