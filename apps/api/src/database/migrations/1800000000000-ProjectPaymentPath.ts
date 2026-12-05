import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectPaymentPath1800000000000 implements MigrationInterface {
    name = 'ProjectPaymentPath1800000000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_payment_steps" ("payment_id" uuid NOT NULL, "step_key" character varying(20) NOT NULL, "done_by" uuid, "done_at" TIMESTAMP WITH TIME ZONE NOT NULL, "file_id" uuid, "file_name" character varying(255), "manual" boolean NOT NULL DEFAULT false, "skipped" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_cb415c8547f0468e3336e2dc96f" PRIMARY KEY ("payment_id", "step_key"))`);
        await queryRunner.query(`CREATE TABLE "project_payment_draft_revisions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "payment_id" uuid NOT NULL, "reason" text NOT NULL, "requested_by" uuid, CONSTRAINT "PK_2553c853d59dba996fdb197428c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "project_payment_steps" ADD CONSTRAINT "FK_project_payment_steps_payment" FOREIGN KEY ("payment_id") REFERENCES "project_payments"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_payment_draft_revisions" ADD CONSTRAINT "FK_project_payment_draft_revisions_payment" FOREIGN KEY ("payment_id") REFERENCES "project_payments"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_payment_draft_revisions" DROP CONSTRAINT "FK_project_payment_draft_revisions_payment"`);
        await queryRunner.query(`ALTER TABLE "project_payment_steps" DROP CONSTRAINT "FK_project_payment_steps_payment"`);
        await queryRunner.query(`DROP TABLE "project_payment_draft_revisions"`);
        await queryRunner.query(`DROP TABLE "project_payment_steps"`);
    }

}
