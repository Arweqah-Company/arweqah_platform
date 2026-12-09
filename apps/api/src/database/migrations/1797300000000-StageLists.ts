import { MigrationInterface, QueryRunner } from "typeorm";

/** Project management, phase 1 (FR-260): the table `project_stage_templates` (the items of the five stage lists). */
export class StageLists1797300000000 implements MigrationInterface {
    name = 'StageLists1797300000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_stage_templates" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "stage" smallint NOT NULL, "name" character varying(200) NOT NULL, "link_kind" character varying(12) NOT NULL DEFAULT 'none', "link_ref" character varying(30), "seq" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_project_stage_templates" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_stage_templates_name" ON "project_stage_templates" ("stage", "name") WHERE deleted_at IS NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."UQ_project_stage_templates_name"`);
        await queryRunner.query(`DROP TABLE "project_stage_templates"`);
    }

}
