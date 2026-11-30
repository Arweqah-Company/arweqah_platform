import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * «Solve with Claude» on any ticket (FR-248): the ticket types the administrator picks, in `problem_fix_ticket_types` (a type leaves it when it is deleted).
 * The type problem reports already become is copied in, so the reports that could be fixed before still can.
 */
export class ProblemFixTicketTypes1796700000000 implements MigrationInterface {
    name = 'ProblemFixTicketTypes1796700000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "problem_fix_ticket_types" ("ticket_type_id" uuid NOT NULL, CONSTRAINT "PK_problem_fix_ticket_types" PRIMARY KEY ("ticket_type_id"))`);
        await queryRunner.query(`ALTER TABLE "problem_fix_ticket_types" ADD CONSTRAINT "FK_problem_fix_ticket_types_type" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_types"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`INSERT INTO "problem_fix_ticket_types" ("ticket_type_id") SELECT "ticket_type_id" FROM "problem_report_settings" WHERE "ticket_type_id" IS NOT NULL ON CONFLICT DO NOTHING`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "problem_fix_ticket_types" DROP CONSTRAINT "FK_problem_fix_ticket_types_type"`);
        await queryRunner.query(`DROP TABLE "problem_fix_ticket_types"`);
    }
}
