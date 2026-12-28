import type { TicketRow } from '../../domain/types/ticket.types';

/** The manager of the unit or project a ticket is raised for (they act like its sender); NULL for a ticket raised for a person. */
export const requesterLeadSql = `(CASE t.requester_kind
  WHEN 'unit' THEN (SELECT le.user_id FROM org_nodes ln JOIN employees le ON le.id = ln.manager_id AND le.deleted_at IS NULL WHERE ln.id = t.requester_unit_id)
  WHEN 'project' THEN (SELECT lp.manager_user_id FROM projects lp WHERE lp.id = t.requester_project_id AND lp.deleted_at IS NULL) END)`;

const unitName = (lang: 'ar' | 'en'): string => `(SELECT x.name FROM org_node_translations x WHERE x.org_node_id = t.requester_unit_id AND x.lang = '${lang}')`;

/** One ticket with the names and the desk settings the rules and screens need. The desk manager is the manager of the department's node. */
export const TICKET_SELECT = `
  SELECT t.id, t.number::int AS number, t.sender_user_id AS "senderUserId", COALESCE(se.full_name, su.name) AS "senderName",
         t.desk_id AS "deskId", t.type_id AS "typeId", ty.name_ar AS "typeNameAr", ty.name_en AS "typeNameEn",
         t.title, t.details, t.priority, to_char(t.needed_by, 'YYYY-MM-DD') AS "neededBy",
         t.assignee_user_id AS "assigneeUserId", COALESCE(ae.full_name, au.name) AS "assigneeName", t.is_personal AS "isPersonal",
         t.status, t.close_reason AS "closeReason", t.first_response_at AS "firstResponseAt", t.close_requested_at AS "closeRequestedAt",
         t.closed_at AS "closedAt", t.last_activity_at AS "lastActivityAt", t.reopen_count AS "reopenCount", t.stale_notified_at AS "staleNotifiedAt",
         t.revision, t.created_at AS "createdAt", dm.user_id AS "deskManagerUserId",
         t.urgent_reason AS "urgentReason", t.requester_kind AS "requesterKind", COALESCE(${unitName('ar')}, rp.name) AS "requesterNameAr", COALESCE(${unitName('en')}, rp.name) AS "requesterNameEn",
         ${requesterLeadSql} AS "requesterLeadUserId",
         se.org_node_id AS "senderNodeId", se.company_id AS "senderCompanyId", ae.org_node_id AS "assigneeNodeId", ae.company_id AS "assigneeCompanyId", n.company_id AS "deskCompanyId",
         d.stale_after_days AS "deskStaleAfterDays", d.reopen_window_days AS "deskReopenWindowDays", d.auto_close_days AS "deskAutoCloseDays",
         ARRAY(SELECT m.user_id FROM ticket_event_mentions m JOIN ticket_events ev ON ev.id = m.event_id WHERE ev.ticket_id = t.id) AS "mentionedUserIds",
         ARRAY(SELECT h.user_id FROM ticket_type_handlers h WHERE h.type_id = t.type_id) AS "typeHandlerUserIds"
  FROM tickets t
  JOIN ticket_types ty ON ty.id = t.type_id
  JOIN ticket_desks d ON d.org_node_id = t.desk_id
  JOIN org_nodes n ON n.id = t.desk_id
  LEFT JOIN employees dm ON dm.id = n.manager_id AND dm.deleted_at IS NULL
  JOIN users su ON su.id = t.sender_user_id
  LEFT JOIN projects rp ON rp.id = t.requester_project_id
  LEFT JOIN employees se ON se.user_id = su.id AND se.deleted_at IS NULL
  LEFT JOIN users au ON au.id = t.assignee_user_id
  LEFT JOIN employees ae ON ae.user_id = au.id AND ae.deleted_at IS NULL`;

interface RawTicket extends Omit<TicketRow, 'priority'> {
  priority: number;
}

export const toTicketRow = (r: RawTicket): TicketRow => ({ ...r, priority: r.priority === 1 ? 1 : 0 });

/** The ticket query with a fixed WHERE fragment (placeholders only, never user text) and a fixed tail such as ORDER BY / LIMIT. */
export const ticketQuery = (where: string, tail = ''): string => `${TICKET_SELECT} WHERE t.deleted_at IS NULL AND (${where}) ${tail}`.trim();

/**
 * «This closed ticket is in the viewer's archive» (FR-233), the viewer being `$viewer` and the days `$days`: their own mark wins (archived after their
 * last restore, or restored and `days` have passed since); with no mark of theirs, the platform rule applies (closed `days` ago). Placeholders only.
 */
export const archivedSql = (viewer: string, days: string): string => `COALESCE(t.status = 'closed' AND COALESCE(
  (SELECT CASE WHEN a.archived_at IS NOT NULL AND (a.restored_at IS NULL OR a.archived_at > a.restored_at) THEN TRUE
               ELSE a.restored_at <= now() - (${days}::int * interval '1 day') END
   FROM ticket_archives a WHERE a.ticket_id = t.id AND a.user_id = ${viewer}::uuid),
  t.closed_at <= now() - (${days}::int * interval '1 day')), FALSE)`;
