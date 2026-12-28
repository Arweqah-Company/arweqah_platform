import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { TicketFiguresRepository } from '../../domain/contracts/ticket-figures.repository';
import type { DeskFigureRows, FiguresFilter, RatingRow, TicketRow } from '../../domain/types/ticket.types';
import { ticketQuery, toTicketRow } from './ticket-sql';

/** «One assignee, or everyone»: the parameter is null when no person is chosen. */
const of = (n: number, column: string): string => `($${n}::uuid IS NULL OR ${column} = $${n}::uuid)`;

const NEEDS_ATTENTION = ticketQuery(
  `t.desk_id = ANY($1) AND ${of(4, 't.assignee_user_id')} AND NOT t.is_personal AND t.status <> 'closed'
   AND (t.needed_by < $2::date OR (t.status = 'open' AND t.last_activity_at <= $3::timestamptz - (d.stale_after_days * interval '1 day')))`,
  'ORDER BY t.needed_by, t.id LIMIT 50',
);

const PERSON_TICKETS = ticketQuery(
  `t.desk_id = ANY($1) AND t.assignee_user_id = $2::uuid AND NOT t.is_personal AND (t.status <> 'closed' OR t.last_activity_at >= $3)`,
  'ORDER BY t.last_activity_at DESC, t.id LIMIT 100',
);

/** Average hours between two timestamps of the same ticket. */
const avgHours = (to: string, from: string, only: string): string => `avg(EXTRACT(EPOCH FROM ${to} - ${from}) / 3600) FILTER (WHERE ${only})`;
const hours = (v: string | null): number | null => (v === null ? null : Math.round(Number(v) * 10) / 10);

@Injectable()
export class TypeOrmTicketFiguresRepository extends TicketFiguresRepository {
  constructor(private readonly ds: DataSource) {
    super();
  }

  async deskFigures(filter: FiguresFilter, since: Date): Promise<DeskFigureRows> {
    const params = [filter.deskIds, since, filter.userId];
    const [totals, outcomes, byType, byAssignee] = await Promise.all([this.totals(params), this.outcomes(params), this.byType(params), this.byAssignee(params)]);
    return { ...totals, outcomes, byType, byAssignee };
  }

  private async totals(params: unknown[]): Promise<Pick<DeskFigureRows, 'openNow' | 'incoming' | 'personalCount' | 'avgFirstResponseHours' | 'avgResolutionHours'>> {
    const rows = await this.ds.query(
      `SELECT count(*) FILTER (WHERE status <> 'closed')::int AS "openNow",
              count(*) FILTER (WHERE created_at >= $2)::int AS incoming,
              count(*) FILTER (WHERE created_at >= $2 AND is_personal)::int AS "personalCount",
              ${avgHours('first_response_at', 'created_at', 'created_at >= $2 AND first_response_at IS NOT NULL')} AS "firstResponse",
              ${avgHours('closed_at', 'created_at', 'created_at >= $2 AND closed_at IS NOT NULL')} AS resolution
       FROM tickets WHERE desk_id = ANY($1) AND ${of(3, 'assignee_user_id')} AND deleted_at IS NULL`,
      params,
    );
    const t = rows[0] ?? {};
    return { openNow: t.openNow ?? 0, incoming: t.incoming ?? 0, personalCount: t.personalCount ?? 0, avgFirstResponseHours: hours(t.firstResponse ?? null), avgResolutionHours: hours(t.resolution ?? null) };
  }

  private async outcomes(params: unknown[]): Promise<DeskFigureRows['outcomes']> {
    const rows = await this.ds.query(
      `SELECT count(*) FILTER (WHERE close_reason = 'confirmed' AND closed_at >= $2)::int AS confirmed,
              count(*) FILTER (WHERE close_reason = 'auto' AND closed_at >= $2)::int AS auto,
              count(*) FILTER (WHERE close_reason = 'not_executed' AND closed_at >= $2)::int AS "notExecuted",
              (SELECT count(*)::int FROM ticket_events ev JOIN tickets x ON x.id = ev.ticket_id WHERE x.deleted_at IS NULL AND x.desk_id = ANY($1) AND ${of(3, 'x.assignee_user_id')} AND ev.type = 'reopened' AND ev.created_at >= $2) AS reopened
       FROM tickets WHERE desk_id = ANY($1) AND ${of(3, 'assignee_user_id')} AND deleted_at IS NULL`,
      params,
    );
    return rows[0] ?? { confirmed: 0, auto: 0, notExecuted: 0, reopened: 0 };
  }

  private byType(params: unknown[]): Promise<DeskFigureRows['byType']> {
    return this.ds.query(
      `SELECT ty.id AS "typeId", ty.desk_id AS "deskId", ty.name_ar AS "nameAr", ty.name_en AS "nameEn", count(t.id)::int AS count
       FROM ticket_types ty LEFT JOIN tickets t ON t.type_id = ty.id AND t.created_at >= $2 AND t.deleted_at IS NULL AND ${of(3, 't.assignee_user_id')}
       WHERE ty.desk_id = ANY($1) GROUP BY ty.id ORDER BY count DESC, ty.name_ar`,
      params,
    );
  }

  private async byAssignee(params: unknown[]): Promise<DeskFigureRows['byAssignee']> {
    const rows: { userId: string | null; deskId: string; name: string | null; open: number; closed: number; firstResponse: string | null }[] = await this.ds.query(
      `SELECT t.assignee_user_id AS "userId", t.desk_id AS "deskId", COALESCE(e.full_name, u.name) AS name,
              count(*) FILTER (WHERE t.status <> 'closed')::int AS open,
              count(*) FILTER (WHERE t.status = 'closed' AND t.closed_at >= $2)::int AS closed,
              ${avgHours('t.first_response_at', 't.created_at', 't.created_at >= $2 AND t.first_response_at IS NOT NULL')} AS "firstResponse"
       FROM tickets t LEFT JOIN users u ON u.id = t.assignee_user_id LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       WHERE t.deleted_at IS NULL AND t.desk_id = ANY($1) AND ${of(3, 't.assignee_user_id')} GROUP BY t.assignee_user_id, t.desk_id, e.full_name, u.name ORDER BY open DESC, name NULLS LAST`,
      params,
    );
    return rows.map((r) => ({ userId: r.userId, deskId: r.deskId, name: r.name, open: r.open, closed: r.closed, avgFirstResponseHours: hours(r.firstResponse) }));
  }

  assignees(deskIds: string[]): Promise<{ id: string; name: string }[]> {
    return this.ds.query(
      `SELECT DISTINCT u.id, COALESCE(e.full_name, u.name) AS name
       FROM tickets t JOIN users u ON u.id = t.assignee_user_id LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       WHERE t.deleted_at IS NULL AND t.desk_id = ANY($1) ORDER BY name`,
      [deskIds],
    );
  }

  ratings(filter: FiguresFilter, since: Date): Promise<RatingRow[]> {
    return this.ds.query(
      `SELECT t.desk_id AS "deskId", t.assignee_user_id AS "userId", COALESCE(e.full_name, u.name) AS name,
              count(*)::int AS closed, count(r.id)::int AS rated, COALESCE(sum(r.stars), 0)::int AS stars,
              count(*) FILTER (WHERE r.stars >= 4)::int AS positive, count(*) FILTER (WHERE r.stars = 3)::int AS neutral,
              count(*) FILTER (WHERE r.stars <= 2)::int AS negative
       FROM tickets t LEFT JOIN ticket_ratings r ON r.ticket_id = t.id
       LEFT JOIN users u ON u.id = t.assignee_user_id LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       WHERE t.deleted_at IS NULL AND t.desk_id = ANY($1) AND t.status = 'closed' AND t.closed_at >= $2 AND ${of(3, 't.assignee_user_id')}
       GROUP BY t.desk_id, t.assignee_user_id, e.full_name, u.name`,
      [filter.deskIds, since, filter.userId],
    );
  }

  async taskMinutes(filter: FiguresFilter, sinceDay: string): Promise<number> {
    const rows = await this.ds.query(
      `SELECT COALESCE(sum(te.minutes), 0)::int AS minutes
       FROM task_time_entries te JOIN tasks k ON k.id = te.task_id JOIN tickets t ON t.id = k.ticket_id
       WHERE t.deleted_at IS NULL AND k.deleted_at IS NULL AND t.desk_id = ANY($1) AND te.worked_on >= $2::date AND ${of(3, 'te.user_id')}`,
      [filter.deskIds, sinceDay, filter.userId],
    );
    return rows[0]?.minutes ?? 0;
  }

  async needsAttention(filter: FiguresFilter, today: string, now: Date): Promise<TicketRow[]> {
    const rows = await this.ds.query(NEEDS_ATTENTION, [filter.deskIds, today, now, filter.userId]);
    return rows.map(toTicketRow);
  }

  async personTickets(filter: FiguresFilter, since: Date): Promise<TicketRow[]> {
    if (!filter.userId) return [];
    const rows = await this.ds.query(PERSON_TICKETS, [filter.deskIds, filter.userId, since]);
    return rows.map(toTicketRow);
  }
}
