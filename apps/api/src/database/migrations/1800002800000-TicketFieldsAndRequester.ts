import type { MigrationInterface, QueryRunner } from "typeorm";

/** The custom fields of ticket types (FR-295), the urgent reason (FR-297) and whose name a ticket is raised in (FR-296). */
export class TicketFieldsAndRequester1800002800000 implements MigrationInterface {
    name = 'TicketFieldsAndRequester1800002800000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "ticket_type_fields" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "type_id" uuid NOT NULL, "label_ar" character varying(120) NOT NULL, "label_en" character varying(120) NOT NULL, "kind" character varying(20) NOT NULL, "required" boolean NOT NULL DEFAULT false, "options" jsonb NOT NULL DEFAULT '[]', "sort_order" integer NOT NULL DEFAULT '0', "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_ticket_type_fields" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_ticket_type_fields_type" ON "ticket_type_fields"  ("type_id") `);
        await queryRunner.query(`CREATE TABLE "ticket_field_values" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ticket_id" uuid NOT NULL, "field_id" uuid NOT NULL, "label_ar" character varying(120) NOT NULL, "label_en" character varying(120) NOT NULL, "kind" character varying(20) NOT NULL, "value" jsonb NOT NULL, CONSTRAINT "PK_ticket_field_values" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_ticket_field_values" ON "ticket_field_values"  ("ticket_id", "field_id") `);
        await queryRunner.query(`ALTER TABLE "ticket_types" ADD "requester_kinds" character varying(10) array NOT NULL DEFAULT '{person}'`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD "urgent_reason" character varying(500)`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD "requester_kind" character varying(10) NOT NULL DEFAULT 'person'`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD "requester_unit_id" uuid`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD "requester_project_id" uuid`);
        await queryRunner.query(`ALTER TABLE "ticket_attachments" ADD "field_id" uuid`);
        await queryRunner.query(`ALTER TABLE "ticket_type_fields" ADD CONSTRAINT "FK_ticket_type_fields_type" FOREIGN KEY ("type_id") REFERENCES "ticket_types"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_field_values" ADD CONSTRAINT "FK_ticket_field_values_ticket" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_field_values" ADD CONSTRAINT "FK_ticket_field_values_field" FOREIGN KEY ("field_id") REFERENCES "ticket_type_fields"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD CONSTRAINT "FK_tickets_requester_unit" FOREIGN KEY ("requester_unit_id") REFERENCES "org_nodes"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD CONSTRAINT "FK_tickets_requester_project" FOREIGN KEY ("requester_project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_attachments" ADD CONSTRAINT "FK_ticket_attachments_field" FOREIGN KEY ("field_id") REFERENCES "ticket_type_fields"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "ticket_attachments" DROP CONSTRAINT "FK_ticket_attachments_field"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP CONSTRAINT "FK_tickets_requester_project"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP CONSTRAINT "FK_tickets_requester_unit"`);
        await queryRunner.query(`ALTER TABLE "ticket_field_values" DROP CONSTRAINT "FK_ticket_field_values_field"`);
        await queryRunner.query(`ALTER TABLE "ticket_field_values" DROP CONSTRAINT "FK_ticket_field_values_ticket"`);
        await queryRunner.query(`ALTER TABLE "ticket_type_fields" DROP CONSTRAINT "FK_ticket_type_fields_type"`);
        await queryRunner.query(`ALTER TABLE "ticket_attachments" DROP COLUMN "field_id"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP COLUMN "requester_project_id"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP COLUMN "requester_unit_id"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP COLUMN "requester_kind"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP COLUMN "urgent_reason"`);
        await queryRunner.query(`ALTER TABLE "ticket_types" DROP COLUMN "requester_kinds"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_ticket_field_values"`);
        await queryRunner.query(`DROP TABLE "ticket_field_values"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ticket_type_fields_type"`);
        await queryRunner.query(`DROP TABLE "ticket_type_fields"`);
    }

}
