import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * «Solve with Claude» (FR-235…FR-242): the settings of the automatic fixing (one row, off, in dry-run mode) and one row per run.
 * No permission key is given to any role: the owner grants the four keys to themselves on the permissions page (standing rule 17 does not apply, decision 575).
 */
export class ProblemFixes1796450000000 implements MigrationInterface {
    name = 'ProblemFixes1796450000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "problem_fix_runs" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "ticket_id" uuid NOT NULL, "started_by" uuid NOT NULL, "mode" character varying(20) NOT NULL, "status" character varying(30) NOT NULL DEFAULT 'queued', "github_run_id" bigint, "dev_pr_number" integer, "dev_pr_url" character varying(300), "live_pr_number" integer, "live_pr_url" character varying(300), "outcome" character varying(20), "comment_ar" text, "log_entry" character varying(300), "error" text, "started_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "finished_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_96eee401888c595422ccb6b2931" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_problem_fix_runs_active" ON "problem_fix_runs"  ("ticket_id") WHERE "status" IN ('queued','dispatched','fixing','dev_pr_open','dev_merged','live_pr_open','live_merged')`);
        await queryRunner.query(`CREATE INDEX "IDX_problem_fix_runs_ticket" ON "problem_fix_runs"  ("ticket_id", "started_at") `);
        await queryRunner.query(`CREATE TABLE "problem_fix_settings" ("id" smallint NOT NULL, "enabled" boolean NOT NULL DEFAULT false, "mode" character varying(20) NOT NULL DEFAULT 'dry_run', "max_runs_per_day" integer NOT NULL DEFAULT '5', "max_files" integer NOT NULL DEFAULT '15', "max_lines" integer NOT NULL DEFAULT '400', "updated_by" uuid, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a285d428b516663b87b7cc2ff4a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`INSERT INTO "problem_fix_settings" ("id") VALUES (1)`);
        await queryRunner.query(`ALTER TABLE "problem_fix_runs" ADD CONSTRAINT "FK_problem_fix_runs_ticket" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "problem_fix_runs" ADD CONSTRAINT "FK_problem_fix_runs_user" FOREIGN KEY ("started_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "problem_fix_runs" DROP CONSTRAINT "FK_problem_fix_runs_user"`);
        await queryRunner.query(`ALTER TABLE "problem_fix_runs" DROP CONSTRAINT "FK_problem_fix_runs_ticket"`);
        await queryRunner.query(`DROP TABLE "problem_fix_settings"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_problem_fix_runs_ticket"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_problem_fix_runs_active"`);
        await queryRunner.query(`DROP TABLE "problem_fix_runs"`);
    }

}
