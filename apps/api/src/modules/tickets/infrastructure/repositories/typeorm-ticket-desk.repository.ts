import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { ReceptionStatus } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { TicketDeskRepository } from '../../domain/contracts/ticket-desk.repository';
import type { DeskRecord, DeskSettingsValues, TypeRecord, TypeValues } from '../../domain/types/ticket.types';

const DESK_COLUMNS = `org_node_id AS "orgNodeId", reception_status AS "receptionStatus", description_ar AS "descriptionAr", description_en AS "descriptionEn",
  accepts_personal AS "acceptsPersonal", default_due_days AS "defaultDueDays", min_lead_days AS "minLeadDays", auto_close_days AS "autoCloseDays",
  reopen_window_days AS "reopenWindowDays", stale_after_days AS "staleAfterDays"`;

const DESKS_BY_ID = `SELECT ${DESK_COLUMNS} FROM ticket_desks WHERE org_node_id = ANY($1)`;

const TYPE_SELECT = `
  SELECT t.id, t.desk_id AS "deskId", t.name_ar AS "nameAr", t.name_en AS "nameEn", t.description_ar AS "descriptionAr", t.description_en AS "descriptionEn",
         t.instructions_ar AS "instructionsAr", t.instructions_en AS "instructionsEn",
         COALESCE((SELECT json_agg(json_build_object('id', u.id, 'name', COALESCE(e.full_name, u.name)) ORDER BY COALESCE(e.full_name, u.name))
                   FROM ticket_type_handlers h JOIN users u ON u.id = h.user_id LEFT JOIN employees e ON e.user_id = u.id AND e.deleted_at IS NULL
                   WHERE h.type_id = t.id), '[]'::json) AS handlers,
         t.due_days AS "dueDays", t.is_personal AS "isPersonal", t.is_active AS "isActive", t.requester_kinds AS "requesterKinds",
         COALESCE((SELECT json_agg(json_build_object('id', f.id, 'labelAr', f.label_ar, 'labelEn', f.label_en, 'kind', f.kind, 'required', f.required, 'options', f.options, 'used', EXISTS (SELECT 1 FROM ticket_field_values v WHERE v.field_id = f.id)) ORDER BY f.sort_order, f.id)
                   FROM ticket_type_fields f WHERE f.type_id = t.id AND f.is_active), '[]'::json) AS fields
  FROM ticket_types t`;

const TYPES_OF_DESKS = `${TYPE_SELECT} WHERE t.desk_id = ANY($1) ORDER BY t.sort_order, t.created_at`;
const TYPE_BY_ID = `${TYPE_SELECT} WHERE t.id = $1`;

@Injectable()
export class TypeOrmTicketDeskRepository extends TicketDeskRepository {
  constructor(private readonly ds: DataSource) {
    super();
  }

  private m(tx?: TransactionContext): EntityManager {
    return managerOf(tx, this.ds.manager);
  }

  async find(deskId: string): Promise<DeskRecord | null> {
    return (await this.findMany([deskId]))[0] ?? null;
  }

  async findMany(deskIds: string[]): Promise<DeskRecord[]> {
    if (!deskIds.length) return [];
    const rows: (Omit<DeskRecord, 'receptionStatus'> & { receptionStatus: string })[] = await this.ds.query(DESKS_BY_ID, [deskIds]);
    return rows.map((r) => ({ ...r, receptionStatus: r.receptionStatus as ReceptionStatus }));
  }

  async save(deskId: string, v: DeskSettingsValues, tx: TransactionContext): Promise<void> {
    await this.m(tx).query(
      `INSERT INTO ticket_desks (org_node_id, reception_status, description_ar, description_en, accepts_personal, default_due_days, min_lead_days, auto_close_days, reopen_window_days, stale_after_days)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (org_node_id) DO UPDATE SET reception_status = $2, description_ar = $3, description_en = $4, accepts_personal = $5, default_due_days = $6,
         min_lead_days = $7, auto_close_days = $8, reopen_window_days = $9, stale_after_days = $10, updated_at = now()`,
      [deskId, v.receptionStatus, v.descriptionAr, v.descriptionEn, v.acceptsPersonal, v.defaultDueDays, v.minLeadDays, v.autoCloseDays, v.reopenWindowDays, v.staleAfterDays],
    );
  }

  typesOfDesks(deskIds: string[]): Promise<TypeRecord[]> {
    if (!deskIds.length) return Promise.resolve([]);
    return this.ds.query(TYPES_OF_DESKS, [deskIds]);
  }

  async type(typeId: string): Promise<TypeRecord | null> {
    const rows: TypeRecord[] = await this.ds.query(TYPE_BY_ID, [typeId]);
    return rows[0] ?? null;
  }

  async insertType(deskId: string, v: TypeValues, tx: TransactionContext): Promise<string> {
    const rows: { id: string }[] = await this.m(tx).query(
      `INSERT INTO ticket_types (desk_id, name_ar, name_en, description_ar, description_en, instructions_ar, instructions_en, due_days, is_personal, is_active, requester_kinds, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM ticket_types WHERE desk_id = $1))
       RETURNING id`,
      [deskId, v.nameAr, v.nameEn, v.descriptionAr, v.descriptionEn, v.instructionsAr, v.instructionsEn, v.dueDays, v.isPersonal, v.isActive, v.requesterKinds ?? ['person']],
    );
    const typeId = rows[0]?.id as string;
    await this.setHandlers(typeId, v.handlerUserIds, tx);
    if (v.fields) await this.setFields(typeId, v.fields, tx);
    return typeId;
  }

  async updateType(typeId: string, v: TypeValues, tx: TransactionContext): Promise<void> {
    await this.m(tx).query(
      `UPDATE ticket_types SET name_ar = $2, name_en = $3, description_ar = $4, description_en = $5, instructions_ar = $6, instructions_en = $7,
         due_days = $8, is_personal = $9, is_active = $10, requester_kinds = COALESCE($11, requester_kinds), updated_at = now() WHERE id = $1`,
      [typeId, v.nameAr, v.nameEn, v.descriptionAr, v.descriptionEn, v.instructionsAr, v.instructionsEn, v.dueDays, v.isPersonal, v.isActive, v.requesterKinds ?? null],
    );
    await this.setHandlers(typeId, v.handlerUserIds, tx);
    if (v.fields) await this.setFields(typeId, v.fields, tx);
  }

  /** Replaces the handlers of a type with exactly these people. */
  private async setHandlers(typeId: string, userIds: string[], tx: TransactionContext): Promise<void> {
    await this.m(tx).query('DELETE FROM ticket_type_handlers WHERE type_id = $1 AND NOT (user_id = ANY($2))', [typeId, userIds]);
    if (userIds.length) await this.m(tx).query('INSERT INTO ticket_type_handlers (type_id, user_id) SELECT $1, u FROM unnest($2::uuid[]) AS u ON CONFLICT DO NOTHING', [typeId, userIds]);
  }

  /** The type has exactly these fields, in this order. A removed field stays, inactive, while a ticket holds a value of it. */
  private async setFields(typeId: string, fields: NonNullable<TypeValues['fields']>, tx: TransactionContext): Promise<void> {
    const m = this.m(tx);
    const kept = fields.flatMap((f) => f.id ?? []);
    await m.query('UPDATE ticket_type_fields f SET is_active = false WHERE f.type_id = $1 AND NOT (f.id = ANY($2::uuid[])) AND EXISTS (SELECT 1 FROM ticket_field_values v WHERE v.field_id = f.id)', [typeId, kept]);
    await m.query('DELETE FROM ticket_type_fields WHERE type_id = $1 AND is_active AND NOT (id = ANY($2::uuid[]))', [typeId, kept]);
    for (const [order, f] of fields.entries()) {
      const values = [typeId, f.labelAr, f.labelEn, f.kind, f.required, JSON.stringify(f.options), order];
      // The id is honoured only for a field of this type; the kind of a field with values never changes (the stored values would not match it).
      if (f.id) {
        await m.query(
          `UPDATE ticket_type_fields t SET label_ar = $2, label_en = $3, kind = CASE WHEN EXISTS (SELECT 1 FROM ticket_field_values v WHERE v.field_id = t.id) THEN t.kind ELSE $4 END,
             required = $5, options = $6::jsonb, sort_order = $7, is_active = true WHERE t.type_id = $1 AND t.id = $8`,
          [...values, f.id],
        );
      } else {
        await m.query('INSERT INTO ticket_type_fields (type_id, label_ar, label_en, kind, required, options, sort_order) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)', values);
      }
    }
  }

  async typeHasTickets(typeId: string): Promise<boolean> {
    return (await this.ds.query('SELECT 1 FROM tickets WHERE type_id = $1 LIMIT 1', [typeId])).length > 0;
  }

  async deleteType(typeId: string, tx: TransactionContext): Promise<void> {
    await this.m(tx).query('DELETE FROM ticket_types WHERE id = $1', [typeId]);
  }
}
