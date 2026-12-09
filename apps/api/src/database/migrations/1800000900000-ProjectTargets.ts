import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectTargets1800000900000 implements MigrationInterface {
    name = 'ProjectTargets1800000900000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_targets" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "name" character varying(200) NOT NULL, "kind" character varying(10) NOT NULL DEFAULT 'support', "indicator" character varying(200) NOT NULL, "unit" character varying(60) NOT NULL, "target_value" integer NOT NULL, "source" character varying(10) NOT NULL DEFAULT 'works', "owner_user_id" uuid, "period_from" date, "period_to" date, "note" text NOT NULL DEFAULT '', "created_by" uuid, CONSTRAINT "PK_5f1dda3db400285fe60c0d0dde4" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_targets_project" ON "project_targets"  ("project_id") `);
        await queryRunner.query(`CREATE TABLE "project_target_works" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "target_id" uuid NOT NULL, "name" character varying(200) NOT NULL, "kind" character varying(80) NOT NULL DEFAULT '', "owner_user_id" uuid, "due_on" date, "status" character varying(12) NOT NULL DEFAULT 'not_started', "contribution" character varying(10) NOT NULL DEFAULT 'direct', "planned" integer NOT NULL DEFAULT '0', "achieved" integer NOT NULL DEFAULT '0', "notes" text NOT NULL DEFAULT '', CONSTRAINT "PK_bf21baf130b03084abe103127b8" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_target_works_target" ON "project_target_works"  ("target_id") `);
        await queryRunner.query(`CREATE TABLE "project_target_work_updates" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "work_id" uuid NOT NULL, "updated_by" uuid, "from_value" integer NOT NULL, "to_value" integer NOT NULL, "note" character varying(500) NOT NULL DEFAULT '', CONSTRAINT "PK_41bf05657ff814a8d2db12b6c59" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_target_work_updates_work" ON "project_target_work_updates"  ("work_id") `);
        await queryRunner.query(`CREATE TABLE "project_target_measurements" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "target_id" uuid NOT NULL, "measured_on" date NOT NULL, "value" integer NOT NULL, "note" character varying(500) NOT NULL DEFAULT '', "recorded_by" uuid, CONSTRAINT "PK_cfb41da48abcf01fd514b86a971" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_target_measurements_target" ON "project_target_measurements"  ("target_id") `);
        await queryRunner.query(`ALTER TABLE "project_targets" ADD CONSTRAINT "FK_project_targets_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_targets" ADD CONSTRAINT "FK_project_targets_owner" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_target_works" ADD CONSTRAINT "FK_project_target_works_target" FOREIGN KEY ("target_id") REFERENCES "project_targets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_target_works" ADD CONSTRAINT "FK_project_target_works_owner" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_target_work_updates" ADD CONSTRAINT "FK_project_target_work_updates_work" FOREIGN KEY ("work_id") REFERENCES "project_target_works"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_target_work_updates" ADD CONSTRAINT "FK_project_target_work_updates_user" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_target_measurements" ADD CONSTRAINT "FK_project_target_measurements_target" FOREIGN KEY ("target_id") REFERENCES "project_targets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_target_measurements" ADD CONSTRAINT "FK_project_target_measurements_user" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_target_measurements" DROP CONSTRAINT "FK_project_target_measurements_user"`);
        await queryRunner.query(`ALTER TABLE "project_target_measurements" DROP CONSTRAINT "FK_project_target_measurements_target"`);
        await queryRunner.query(`ALTER TABLE "project_target_work_updates" DROP CONSTRAINT "FK_project_target_work_updates_user"`);
        await queryRunner.query(`ALTER TABLE "project_target_work_updates" DROP CONSTRAINT "FK_project_target_work_updates_work"`);
        await queryRunner.query(`ALTER TABLE "project_target_works" DROP CONSTRAINT "FK_project_target_works_owner"`);
        await queryRunner.query(`ALTER TABLE "project_target_works" DROP CONSTRAINT "FK_project_target_works_target"`);
        await queryRunner.query(`ALTER TABLE "project_targets" DROP CONSTRAINT "FK_project_targets_owner"`);
        await queryRunner.query(`ALTER TABLE "project_targets" DROP CONSTRAINT "FK_project_targets_project"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_target_measurements_target"`);
        await queryRunner.query(`DROP TABLE "project_target_measurements"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_target_work_updates_work"`);
        await queryRunner.query(`DROP TABLE "project_target_work_updates"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_target_works_target"`);
        await queryRunner.query(`DROP TABLE "project_target_works"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_targets_project"`);
        await queryRunner.query(`DROP TABLE "project_targets"`);
    }

}
