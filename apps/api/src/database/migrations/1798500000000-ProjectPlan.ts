import { MigrationInterface, QueryRunner } from "typeorm";

/** The published plan of a project (FR-266). */
export class ProjectPlan1798500000000 implements MigrationInterface {
    name = 'ProjectPlan1798500000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_plan_items" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "parent_id" uuid, "seq" integer NOT NULL, "level" smallint NOT NULL, "name" character varying(200) NOT NULL, "planned_start" date, "planned_end" date, "progress" smallint NOT NULL DEFAULT '0', "assignee_user_id" uuid, "milestone" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_8a5b12aa90773f9570923e76e63" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_plan_items_project_seq" ON "project_plan_items"  ("project_id", "seq") `);
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD CONSTRAINT "FK_project_plan_items_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD CONSTRAINT "FK_project_plan_items_parent" FOREIGN KEY ("parent_id") REFERENCES "project_plan_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD CONSTRAINT "FK_project_plan_items_assignee" FOREIGN KEY ("assignee_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP CONSTRAINT "FK_project_plan_items_assignee"`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP CONSTRAINT "FK_project_plan_items_parent"`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP CONSTRAINT "FK_project_plan_items_project"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_plan_items_project_seq"`);
        await queryRunner.query(`DROP TABLE "project_plan_items"`);
    }

}
