import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Archiving closed tickets for each person (FR-233): `ticket_archives` (a person's own archive / restore mark), `ticket_settings` (one row: the
 * days after which a closed ticket leaves the lists) and the three keys (`tickets.archive` and `tickets.restore` at `own` for «everyone» and `subtree` for «node_head», `tickets.archive_view` at `all`; FR-245)
 * for the automatic roles «everyone» and «node_head» (standing rule 17), only where a role lacks them.
 * `tickets.settings_edit` is for the administrator and is not given to a role here.
 */

export class TicketArchive1796500000000 implements MigrationInterface {
    name = 'TicketArchive1796500000000'

    private readonly keys = ['tickets.archive', 'tickets.archive_view', 'tickets.restore'];

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "ticket_archives" ("ticket_id" uuid NOT NULL, "user_id" uuid NOT NULL, "archived_at" TIMESTAMP WITH TIME ZONE, "restored_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_5f1fbb43b33f89df6b8070f3268" PRIMARY KEY ("ticket_id", "user_id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_ticket_archives_user" ON "ticket_archives"  ("user_id") `);
        await queryRunner.query(`CREATE TABLE "ticket_settings" ("id" smallint NOT NULL, "archive_after_days" integer NOT NULL DEFAULT '30', "updated_by" uuid, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5254b1389f0d3404f5beb78a42e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "ticket_archives" ADD CONSTRAINT "FK_ticket_archives_ticket" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_archives" ADD CONSTRAINT "FK_ticket_archives_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`INSERT INTO "ticket_settings" ("id", "archive_after_days") VALUES (1, 30)`);
        await queryRunner.query(`
            INSERT INTO role_permissions (role_id, permission_key, scope)
            SELECT r.id, k.key, CASE WHEN k.key = 'tickets.archive_view' THEN 'all' WHEN r.auto_rule = 'node_head' THEN 'subtree' ELSE 'own' END
            FROM roles r CROSS JOIN unnest($1::text[]) AS k(key)
            WHERE r.auto_rule IN ('everyone', 'node_head')
            AND NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id = r.id AND p.permission_key = k.key)`,
            [this.keys]);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM role_permissions p USING roles r WHERE p.role_id = r.id AND r.auto_rule IN ('everyone', 'node_head') AND p.permission_key = ANY($1)`, [this.keys]);
        await queryRunner.query(`ALTER TABLE "ticket_archives" DROP CONSTRAINT "FK_ticket_archives_user"`);
        await queryRunner.query(`ALTER TABLE "ticket_archives" DROP CONSTRAINT "FK_ticket_archives_ticket"`);
        await queryRunner.query(`DROP TABLE "ticket_settings"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ticket_archives_user"`);
        await queryRunner.query(`DROP TABLE "ticket_archives"`);
    }

}
