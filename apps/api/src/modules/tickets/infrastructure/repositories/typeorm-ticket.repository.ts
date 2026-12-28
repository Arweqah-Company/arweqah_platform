import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { Paginated, TicketGrouping, TicketSortKey } from '@arweqah-platform/shared';
import { TICKET_REACTABLE_EVENTS } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { likeContains } from '../../../../common/infrastructure/sql-like';
import { returnedRows } from '../../../../common/infrastructure/query-result';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { TicketRepository } from '../../domain/contracts/ticket.repository';
import type {
  ArchiveReach,
  AttachmentRow,
  MentionRow,
  FieldValueRow,
  FilterOptionsRows,
  NewEvent,
  NewTicket,
  ReplyEdit,
  ReplyRecord,
  TicketEventRow,
  TicketListFilters,
  TicketPatch,
  TicketRow,
  TicketViewer,
  ViewerScope,
} from '../../domain/types/ticket.types';
import { archivedSql, requesterLeadSql, ticketQuery, toTicketRow } from './ticket-sql';

/** The column each way of ordering reads (fixed names only reach the SQL text). */
const SORT_COLUMN: Record<TicketSortKey, string> = { activity: 't.last_activity_at', created: 't.created_at' };

const ORDER_BY_GROUP: Record<TicketGrouping, string> = {
  assignee: `COALESCE(ae.full_name, au.name) NULLS LAST, `,
  status: `t.status, `,
  desk: `t.desk_id, `,
  type: `ty.name_ar, `,
};

/** Open tickets come first in every list, then those waiting for confirmation, then the closed ones (FR-293). */
const OPEN_FIRST = `CASE t.status WHEN 'open' THEN 0 WHEN 'close_requested' THEN 1 ELSE 2 END, `;

/** The viewer ($1) stands as the sender: they sent it, or they lead the unit or project it was raised for. */
const SENDER_SQL = `(t.sender_user_id = $1 OR ${requesterLeadSql} = $1)`;

/** Where each kind of scope looks: the people of a ticket (sender, assignee) or its desk. */
const PEOPLE_COLUMNS = { node: ['se.org_node_id', 'ae.org_node_id'], company: ['se.company_id', 'ae.company_id', 'n.company_id'] };
const DESK_COLUMNS = { node: ['t.desk_id'], company: ['n.company_id'] };

/** SQL for "inside this scope" (the value is added to `values`); a scope that reaches nothing is FALSE. */
function scopeSql(scope: ViewerScope, columns: { node: string[]; company: string[] }, values: unknown[]): string {
  if (scope.kind === 'all') return 'TRUE';
  if (scope.kind === 'none') return 'FALSE';
  values.push(scope.kind === 'company' ? scope.companyId : [...scope.ids]);
  const p = `$${values.length}`;
  return scope.kind === 'company' ? `(${columns.company.map((c) => `${c} = ${p}`).join(' OR ')})` : `(${columns.node.map((c) => `${c} = ANY(${p})`).join(' OR ')})`;
}

/** A ticket is in the viewer's inbox as its assignee, as a handler of its type while nobody has taken it, as the manager of its desk, or when its desk is one they may handle (never a personal one except for its assignee). */
const inboxSql = (viewer: TicketViewer, values: unknown[]): string => `(t.assignee_user_id = $1 OR (t.assignee_user_id IS NULL AND NOT t.is_personal AND EXISTS (SELECT 1 FROM ticket_type_handlers h WHERE h.type_id = t.type_id AND h.user_id = $1)) OR (NOT t.is_personal AND (dm.user_id = $1 OR ${scopeSql(viewer.handle, DESK_COLUMNS, values)})))`;

/** A ticket is in the viewer's team tab when its sender or assignee is inside the scope of their view permission (never a personal one). */
const teamSql = (viewer: TicketViewer, values: unknown[]): string => `($1::uuid IS NOT NULL AND NOT t.is_personal AND ${scopeSql(viewer.view, PEOPLE_COLUMNS, values)})` // $1 (the viewer) is always bound, so it must always be used;

/**
 * The tickets a key reaches (FR-245), the viewer being $1: the ones they sent, hold, or whose desk they manage, and (never personal ones of others) those whose
 * sender or assignee sits inside the key's scope. A key not held reaches nothing.
 */
const reachSql = (viewer: TicketViewer, reach: ArchiveReach, values: unknown[]): string =>
  reach.held
    ? `(${SENDER_SQL} OR t.assignee_user_id = $1 OR (NOT t.is_personal AND (dm.user_id = $1 OR (t.assignee_user_id IS NULL AND EXISTS (SELECT 1 FROM ticket_type_handlers h WHERE h.type_id = t.type_id AND h.user_id = $1)) OR ${scopeSql(reach.people, PEOPLE_COLUMNS, values)})))`
    : 'FALSE';

/** «The custom field of `<field id>:<value>` holds that value» (a multiple choice: holds it among others). */
function fieldSql(pair: string, values: unknown[]): string {
  const at = pair.indexOf(':');
  values.push(pair.slice(0, at), pair.slice(at + 1));
  return `EXISTS (SELECT 1 FROM ticket_field_values v WHERE v.ticket_id = t.id AND v.field_id::text = $${values.length - 1} AND (v.value->>'v' = $${values.length} OR (jsonb_typeof(v.value->'v') = 'array' AND v.value->'v' ? $${values.length})))`;
}

/** The employees of a ticket's sender and assignee, for the people-based scope. */
const PEOPLE_JOINS = `LEFT JOIN employees se ON se.user_id = t.sender_user_id AND se.deleted_at IS NULL LEFT JOIN employees ae ON ae.user_id = t.assignee_user_id AND ae.deleted_at IS NULL`;

/** The tables a list's WHERE reads (the ticket, its type, its desk's node and manager, the people of the ticket). */
const LIST_FROM = `FROM tickets t JOIN ticket_types ty ON ty.id = t.type_id JOIN org_nodes n ON n.id = t.desk_id LEFT JOIN employees dm ON dm.id = n.manager_id AND dm.deleted_at IS NULL ${PEOPLE_JOINS}`;

const HAS_INBOX = `SELECT (EXISTS (SELECT 1 FROM ticket_type_handlers WHERE user_id = $1)
  OR EXISTS (SELECT 1 FROM ticket_desks d JOIN org_nodes n ON n.id = d.org_node_id JOIN employees e ON e.id = n.manager_id AND e.deleted_at IS NULL WHERE e.user_id = $1)) AS yes`;

const STALE = ticketQuery(`t.status = 'open' AND t.last_activity_at <= $1::timestamptz - (d.stale_after_days * interval '1 day')
  AND (t.stale_notified_at IS NULL OR t.stale_notified_at < t.last_activity_at)`);

/** The filters that compare a column of the ticket, each value bound. */
function columnSql(f: TicketListFilters, values: unknown[]): string[] {
  const equals = (column: string, value: unknown) => `${column} = $${values.push(value)}`;
  const where: string[] = [];
  if (f.deskId) where.push(equals('t.desk_id', f.deskId));
  if (f.typeId) where.push(equals('t.type_id', f.typeId));
  if (f.assigneeId) where.push(equals('t.assignee_user_id', f.assigneeId));
  if (f.status === 'not_closed') where.push(`t.status <> 'closed'`);
  else if (f.status) where.push(equals('t.status', f.status));
  if (f.assignedToMe) where.push('t.assignee_user_id = $1');
  return where;
}

@Injectable()
export class TypeOrmTicketRepository extends TicketRepository {
  constructor(private readonly ds: DataSource) {
    super();
  }

  private m(tx?: TransactionContext): EntityManager {
    return managerOf(tx, this.ds.manager);
  }

  async insert(d: NewTicket, tx: TransactionContext): Promise<string> {
    const rows: { id: string }[] = await this.m(tx).query(
      `INSERT INTO tickets (sender_user_id, desk_id, type_id, title, details, priority, needed_by, assignee_user_id, is_personal, urgent_reason, requester_kind, requester_unit_id, requester_project_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
      [d.senderUserId, d.deskId, d.typeId, d.title, d.details, d.priority, d.neededBy, d.assigneeUserId, d.isPersonal, d.urgentReason, d.requesterKind, d.requesterUnitId, d.requesterProjectId],
    );
    return rows[0]?.id as string;
  }

  async appendEvent(e: NewEvent, tx: TransactionContext): Promise<string> {
    const m = this.m(tx);
    const rows: { id: string }[] = await m.query('INSERT INTO ticket_events (ticket_id, type, actor_user_id, body, parent_event_id, reply_to_user_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id', [e.ticketId, e.type, e.actorUserId, e.body, e.parentEventId ?? null, e.replyToUserId ?? null]);
    const id = rows[0]?.id as string;
    for (const userId of e.mentionIds ?? []) await m.query('INSERT INTO ticket_event_mentions (event_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, userId]);
    for (const fileId of e.fileIds) await m.query('INSERT INTO ticket_attachments (event_id, file_id) VALUES ($1, $2)', [id, fileId]);
    for (const f of e.fieldFiles ?? []) await m.query('INSERT INTO ticket_attachments (event_id, file_id, field_id) VALUES ($1, $2, $3)', [id, f.fileId, f.fieldId]);
    return id;
  }

  async insertFieldValues(ticketId: string, values: Omit<FieldValueRow, 'ticketId'>[], tx: TransactionContext): Promise<void> {
    for (const v of values) await this.m(tx).query('INSERT INTO ticket_field_values (ticket_id, field_id, label_ar, label_en, kind, value) VALUES ($1, $2, $3, $4, $5, $6::jsonb)', [ticketId, v.fieldId, v.labelAr, v.labelEn, v.kind, JSON.stringify(v.value)]);
  }

  fieldValues(ticketIds: string[]): Promise<FieldValueRow[]> {
    if (!ticketIds.length) return Promise.resolve([]);
    return this.ds.query(
      `SELECT v.ticket_id AS "ticketId", v.field_id AS "fieldId", v.label_ar AS "labelAr", v.label_en AS "labelEn", v.kind, v.value
       FROM ticket_field_values v JOIN ticket_type_fields f ON f.id = v.field_id WHERE v.ticket_id = ANY($1) ORDER BY f.sort_order, f.id`,
      [ticketIds],
    );
  }

  async find(id: string, tx?: TransactionContext): Promise<TicketRow | null> {
    const rows = await this.m(tx).query(ticketQuery('t.id = $1'), [id]);
    return rows[0] ? toTicketRow(rows[0]) : null;
  }

  async patch(id: string, expectedRevision: number, p: TicketPatch, tx: TransactionContext): Promise<boolean> {
    const sets = ['revision = revision + 1', 'updated_at = now()'];
    const values: unknown[] = [id, expectedRevision];
    const set = (column: string, value: unknown) => {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    };
    if (p.status !== undefined) set('status', p.status);
    if (p.closeReason !== undefined) set('close_reason', p.closeReason);
    if (p.firstResponseAt !== undefined) set('first_response_at', p.firstResponseAt);
    if (p.closeRequestedAt !== undefined) set('close_requested_at', p.closeRequestedAt);
    if (p.closedAt !== undefined) set('closed_at', p.closedAt);
    if (p.lastActivityAt !== undefined) set('last_activity_at', p.lastActivityAt);
    if (p.assigneeUserId !== undefined) set('assignee_user_id', p.assigneeUserId);
    if (p.deletedAt !== undefined) set('deleted_at', p.deletedAt);
    if (p.reopenCountIncrement) sets.push('reopen_count = reopen_count + 1');
    const sql = `UPDATE tickets SET ${sets.join(', ')} WHERE id = $1 AND revision = $2 RETURNING id`; // column names are fixed above, values are parameters
    const result = await this.m(tx).query(sql, values);
    return returnedRows<{ id: string }>(result).length === 1;
  }

  /** The WHERE clause of a list (the viewer is $1) and its values. */
  private listWhere(f: TicketListFilters): { clause: string; values: unknown[] } {
    const values: unknown[] = [f.viewer.userId];
    // only the chosen tab is built: each builder pushes its scope value, and a value no part of the query uses makes PostgreSQL fail (500)
    const first = { mine: () => SENDER_SQL, inbox: () => inboxSql(f.viewer, values), team: () => teamSql(f.viewer, values) }[f.tab]();
    const where: string[] = ['t.deleted_at IS NULL', first];
    where.push(...columnSql(f, values));
    values.push(f.archive.afterDays);
    where.push(`${f.archive.archived ? '' : 'NOT '}${archivedSql('$1', `$${values.length}`)}`);
    if (f.ids) where.push(`t.id = ANY($${values.push(f.ids)}::uuid[])`);
    if (f.reach) where.push(reachSql(f.viewer, f.reach, values));
    if (f.search) {
      values.push(likeContains(f.search));
      const p = `$${values.length}`;
      where.push(`(t.title ILIKE ${p} OR t.details ILIKE ${p} OR t.urgent_reason ILIKE ${p} OR ('TKT-' || lpad(t.number::text, 6, '0')) ILIKE ${p}
        OR EXISTS (SELECT 1 FROM ticket_field_values v WHERE v.ticket_id = t.id AND v.kind IN ('text', 'long_text', 'link', 'choice', 'multi_choice') AND (CASE WHEN v.value ? 'labels' THEN v.value->>'labels' ELSE v.value->>'v' END) ILIKE ${p}))`);
    }
    for (const pair of f.fields ?? []) where.push(fieldSql(pair, values));
    return { clause: where.join(' AND '), values };
  }

  async list(f: TicketListFilters): Promise<Paginated<TicketRow> & { groupBy: TicketGrouping | null }> {
    const { clause, values } = this.listWhere(f);
    const order = `${f.groupBy ? ORDER_BY_GROUP[f.groupBy] : ''}${OPEN_FIRST}${SORT_COLUMN[f.sort]} ${f.dir === 'asc' ? 'ASC' : 'DESC'}, t.id`;
    const page = [...values, f.pageSize, (f.page - 1) * f.pageSize];
    const listSql = ticketQuery(clause, `ORDER BY ${order} LIMIT $${page.length - 1} OFFSET $${page.length}`);
    const countSql = `SELECT count(*)::int AS n ${LIST_FROM} WHERE ${clause}`;
    const [rows, count] = await Promise.all([this.ds.query(listSql, page), this.ds.query(countSql, values)]);
    return { items: rows.map(toTicketRow), total: count[0]?.n ?? 0, page: f.page, pageSize: f.pageSize, groupBy: f.groupBy ?? null };
  }

  async archiveClosed(f: TicketListFilters): Promise<number> {
    const { clause, values } = this.listWhere({ ...f, status: 'closed', archive: { ...f.archive, archived: false }, reach: f.viewer.archive });
    // the closed tickets the person sees now that are not archived for them yet: one set-based insert (archiving again moves the mark past a restore)
    const sql = `INSERT INTO ticket_archives (ticket_id, user_id, archived_at) SELECT t.id, $1::uuid, now() ${LIST_FROM} WHERE ${clause}
      ON CONFLICT (ticket_id, user_id) DO UPDATE SET archived_at = EXCLUDED.archived_at RETURNING ticket_id`;
    return returnedRows<{ ticket_id: string }>(await this.ds.query(sql, values)).length;
  }

  async events(ticketId: string): Promise<TicketEventRow[]> {
    return this.ds.query(
      `SELECT ev.id, ev.type, ev.actor_user_id AS "actorUserId", COALESCE(e.full_name, u.name) AS "actorName", ev.body, ev.created_at AS "createdAt", ev.edited_at AS "editedAt", ev.deleted_at AS "deletedAt",
              e.id AS "actorEmployeeId", e.photo_file_id AS "actorPhotoFileId",
              ev.parent_event_id AS "parentEventId", ev.reply_to_user_id AS "replyToUserId", COALESCE(re.full_name, ru.name) AS "replyToName"
       FROM ticket_events ev LEFT JOIN users u ON u.id = ev.actor_user_id LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL
       LEFT JOIN users ru ON ru.id = ev.reply_to_user_id LEFT JOIN employees re ON re.user_id = ru.id AND re.deleted_at IS NULL
       WHERE ev.ticket_id = $1 ORDER BY ev.created_at, ev.id`,
      [ticketId],
    );
  }

  attachments(eventIds: string[]): Promise<AttachmentRow[]> {
    if (!eventIds.length) return Promise.resolve([]);
    return this.ds.query(
      `SELECT a.event_id AS "eventId", a.file_id AS "fileId", a.field_id AS "fieldId", f.original_name AS "originalName", f.content_type AS "contentType", f.size
       FROM ticket_attachments a JOIN files f ON f.id = a.file_id WHERE a.event_id = ANY($1) ORDER BY f.original_name`,
      [eventIds],
    );
  }

  mentions(eventIds: string[]): Promise<MentionRow[]> {
    if (!eventIds.length) return Promise.resolve([]);
    return this.ds.query(
      `SELECT m.event_id AS "eventId", m.user_id AS "userId", COALESCE(e.full_name, u.name) AS name
       FROM ticket_event_mentions m JOIN users u ON u.id = m.user_id LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL WHERE m.event_id = ANY($1)`,
      [eventIds],
    );
  }

  async answerableEvent(ticketId: string, eventId: string): Promise<{ id: string; parentEventId: string | null; actorUserId: string | null } | null> {
    const rows = await this.ds.query(`SELECT id, parent_event_id AS "parentEventId", actor_user_id AS "actorUserId" FROM ticket_events WHERE ticket_id = $1 AND id = $2 AND type = 'reply'`, [ticketId, eventId]);
    return rows[0] ?? null;
  }

  async reply(ticketId: string, eventId: string): Promise<ReplyRecord | null> {
    const rows = await this.ds.query(`SELECT id, actor_user_id AS "actorUserId", created_at AS "createdAt" FROM ticket_events WHERE ticket_id = $1 AND id = $2 AND type = 'reply' AND deleted_at IS NULL`, [ticketId, eventId]);
    return rows[0] ?? null;
  }

  async reactableEvent(ticketId: string, eventId: string): Promise<ReplyRecord | null> {
    const rows = await this.ds.query(
      `SELECT id, actor_user_id AS "actorUserId", created_at AS "createdAt" FROM ticket_events WHERE ticket_id = $1 AND id = $2 AND type = ANY($3) AND deleted_at IS NULL AND btrim(coalesce(body, '')) <> ''`,
      [ticketId, eventId, [...TICKET_REACTABLE_EVENTS]],
    );
    return rows[0] ?? null;
  }

  async editReply(eventId: string, edit: ReplyEdit, tx: TransactionContext): Promise<boolean> {
    const m = this.m(tx);
    // Only while the reply is still live: a delete that committed after the edit read it wins (its text and mentions stay cleared).
    const live = await m.query('UPDATE ticket_events SET body = $2, edited_at = $3 WHERE id = $1 AND deleted_at IS NULL RETURNING id', [eventId, edit.body, edit.editedAt]);
    if (returnedRows<{ id: string }>(live).length === 0) return false;
    await m.query('DELETE FROM ticket_event_mentions WHERE event_id = $1 AND NOT (user_id = ANY($2))', [eventId, edit.mentionIds]);
    for (const userId of edit.mentionIds) await m.query('INSERT INTO ticket_event_mentions (event_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [eventId, userId]);
    return true;
  }

  async deleteReply(eventId: string, at: Date, tx: TransactionContext): Promise<void> {
    const m = this.m(tx);
    await m.query('UPDATE ticket_events SET body = NULL, deleted_at = $2 WHERE id = $1', [eventId, at]);
    await m.query('DELETE FROM ticket_event_mentions WHERE event_id = $1', [eventId]);
    await m.query('DELETE FROM ticket_attachments WHERE event_id = $1', [eventId]);
    await m.query("DELETE FROM conversation_reactions WHERE target_type = 'ticket_event' AND target_id = $1", [eventId]);
  }

  async attachedFile(ticketId: string, fileId: string): Promise<boolean> {
    const rows = await this.ds.query('SELECT 1 FROM ticket_attachments a JOIN ticket_events ev ON ev.id = a.event_id WHERE ev.ticket_id = $1 AND a.file_id = $2 LIMIT 1', [ticketId, fileId]);
    return rows.length > 0;
  }

  async filterOptions(viewer: TicketViewer): Promise<FilterOptionsRows> {
    const values: unknown[] = [viewer.userId];
    const inbox = inboxSql(viewer, values);
    const team = teamSql(viewer, values);
    const visible = `FROM tickets t JOIN org_nodes n ON n.id = t.desk_id LEFT JOIN employees dm ON dm.id = n.manager_id AND dm.deleted_at IS NULL ${PEOPLE_JOINS} WHERE t.deleted_at IS NULL AND (${SENDER_SQL} OR ${inbox} OR ${team})`;
    const desksSql = `SELECT DISTINCT t.desk_id AS id ${visible}`;
    const typesSql = `SELECT ty.id, ty.desk_id AS "deskId", ty.name_ar AS "nameAr", ty.name_en AS "nameEn",
      COALESCE((SELECT json_agg(json_build_object('id', f.id, 'labelAr', f.label_ar, 'labelEn', f.label_en, 'kind', f.kind, 'options', f.options) ORDER BY f.sort_order, f.id)
        FROM ticket_type_fields f WHERE f.type_id = ty.id AND f.is_active AND f.kind IN ('choice', 'multi_choice', 'yes_no', 'date')), '[]'::json) AS fields FROM ticket_types ty WHERE ty.id IN (SELECT t.type_id ${visible}) ORDER BY ty.name_ar`;
    const assigneeValues: unknown[] = [viewer.userId];
    const assigneesSql = `SELECT DISTINCT u.id, COALESCE(e.full_name, u.name) AS name FROM tickets t JOIN org_nodes n ON n.id = t.desk_id LEFT JOIN employees dm ON dm.id = n.manager_id AND dm.deleted_at IS NULL
      JOIN users u ON u.id = t.assignee_user_id LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL WHERE t.deleted_at IS NULL AND ${inboxSql(viewer, assigneeValues)} ORDER BY name`;
    const mineSql = `SELECT count(*)::int AS n FROM tickets t WHERE t.deleted_at IS NULL AND t.status <> 'closed' AND t.assignee_user_id = $1`;
    const [desks, types, assignees, inboxRow, mine] = await Promise.all([
      this.ds.query(desksSql, values),
      this.ds.query(typesSql, values),
      this.ds.query(assigneesSql, assigneeValues),
      this.ds.query(HAS_INBOX, [viewer.userId]),
      this.ds.query(mineSql, [viewer.userId]),
    ]);
    return { desks: desks.map((d: { id: string }) => d.id), types, assignees, hasInbox: !!inboxRow[0]?.yes || viewer.handle.kind !== 'none', hasTeam: viewer.view.kind !== 'none', assignedToMe: mine[0]?.n ?? 0 };
  }

  async staleCandidates(now: Date): Promise<TicketRow[]> {
    const rows = await this.ds.query(STALE, [now]);
    return rows.map(toTicketRow);
  }

  async markStaleNotified(ids: string[], at: Date): Promise<void> {
    if (ids.length) await this.ds.query('UPDATE tickets SET stale_notified_at = $2 WHERE id = ANY($1)', [ids, at]);
  }

  async reassignOrphanedPersonal(typeId: string, newAssigneeUserId: string, tx: TransactionContext): Promise<number> {
    const result = await this.m(tx).query(
      `UPDATE tickets t SET assignee_user_id = $2, revision = revision + 1, updated_at = now()
       WHERE t.type_id = $1 AND t.is_personal AND t.status <> 'closed' AND t.deleted_at IS NULL
         AND (t.assignee_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM users a WHERE a.id = t.assignee_user_id AND a.is_active))
       RETURNING t.id`,
      [typeId, newAssigneeUserId],
    );
    return returnedRows<{ id: string }>(result).length;
  }

  async orphanedPersonalCount(deskId: string): Promise<number> {
    const rows = await this.ds.query(
      `SELECT count(*)::int AS n FROM tickets t WHERE t.desk_id = $1 AND t.is_personal AND t.status <> 'closed' AND t.deleted_at IS NULL
         AND (t.assignee_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM users a WHERE a.id = t.assignee_user_id AND a.is_active))`,
      [deskId],
    );
    return rows[0]?.n ?? 0;
  }
}
