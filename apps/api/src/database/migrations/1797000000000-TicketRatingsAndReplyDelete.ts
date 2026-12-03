import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Stars when a sender confirms a closing (FR-251) and deleting one's own ticket reply (FR-252): the table `ticket_ratings`, the column
 * `ticket_events.deleted_at`, and the keys `tickets.rate`, `tickets.rating_view`, `tickets.reply_delete` (scope `all`) for the automatic roles
 * «everyone» and «node_head» (standing rule 17), only where a role lacks them.
 */
export class TicketRatingsAndReplyDelete1797000000000 implements MigrationInterface {
    name = 'TicketRatingsAndReplyDelete1797000000000'

    private readonly keys = ['tickets.rate', 'tickets.rating_view', 'tickets.reply_delete'];

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "ticket_events" ADD "deleted_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`CREATE TABLE "ticket_ratings" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ticket_id" uuid NOT NULL, "rater_user_id" uuid NOT NULL, "rated_user_id" uuid, "desk_id" uuid NOT NULL, "stars" smallint NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_ticket_ratings_stars" CHECK ("stars" BETWEEN 1 AND 5), CONSTRAINT "PK_ticket_ratings" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_ticket_ratings_ticket" ON "ticket_ratings" ("ticket_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_ticket_ratings_rated_user" ON "ticket_ratings" ("rated_user_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_ticket_ratings_desk" ON "ticket_ratings" ("desk_id") `);
        await queryRunner.query(`ALTER TABLE "ticket_ratings" ADD CONSTRAINT "FK_ticket_ratings_ticket" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_ratings" ADD CONSTRAINT "FK_ticket_ratings_rater" FOREIGN KEY ("rater_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_ratings" ADD CONSTRAINT "FK_ticket_ratings_rated" FOREIGN KEY ("rated_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_ratings" ADD CONSTRAINT "FK_ticket_ratings_desk" FOREIGN KEY ("desk_id") REFERENCES "org_nodes"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`
            INSERT INTO role_permissions (role_id, permission_key, scope)
            SELECT r.id, k.key, 'all' FROM roles r CROSS JOIN unnest($1::text[]) AS k(key)
            WHERE r.auto_rule IN ('everyone', 'node_head')
            AND NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id = r.id AND p.permission_key = k.key)`,
            [this.keys]);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM role_permissions p USING roles r WHERE p.role_id = r.id AND r.auto_rule IN ('everyone', 'node_head') AND p.permission_key = ANY($1)`, [this.keys]);
        await queryRunner.query(`ALTER TABLE "ticket_ratings" DROP CONSTRAINT "FK_ticket_ratings_desk"`);
        await queryRunner.query(`ALTER TABLE "ticket_ratings" DROP CONSTRAINT "FK_ticket_ratings_rated"`);
        await queryRunner.query(`ALTER TABLE "ticket_ratings" DROP CONSTRAINT "FK_ticket_ratings_rater"`);
        await queryRunner.query(`ALTER TABLE "ticket_ratings" DROP CONSTRAINT "FK_ticket_ratings_ticket"`);
        await queryRunner.query(`DROP TABLE "ticket_ratings"`);
        await queryRunner.query(`ALTER TABLE "ticket_events" DROP COLUMN "deleted_at"`);
    }

}
