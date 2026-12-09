import { MigrationInterface, QueryRunner } from "typeorm";

/** Project stage lists (FR-265): ticks, skips and the extra items of one project. */
export class ProjectStages1798000000000 implements MigrationInterface {
    name = 'ProjectStages1798000000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_stage_checks" ("project_id" uuid NOT NULL, "item_id" uuid NOT NULL, "checked_by" uuid, "checked_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_7d2d9aa189a7553857666b19a2c" PRIMARY KEY ("project_id", "item_id"))`);
        await queryRunner.query(`CREATE TABLE "project_stage_skips" ("project_id" uuid NOT NULL, "item_id" uuid NOT NULL, "reason" character varying(300), "skipped_by" uuid, "skipped_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_ecc7a67267899073c583d9d022c" PRIMARY KEY ("project_id", "item_id"))`);
        await queryRunner.query(`CREATE TABLE "project_stage_extra_items" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "project_id" uuid NOT NULL, "stage" smallint NOT NULL, "name" character varying(200) NOT NULL, "link_kind" character varying(12) NOT NULL DEFAULT 'none', "link_ref" character varying(30), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_df593702714369eaa0fd7341b9d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_stage_extra_items_project" ON "project_stage_extra_items"  ("project_id") `);
        await queryRunner.query(`ALTER TABLE "project_stage_checks" ADD CONSTRAINT "FK_project_stage_checks_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_stage_skips" ADD CONSTRAINT "FK_project_stage_skips_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_stage_extra_items" ADD CONSTRAINT "FK_project_stage_extra_items_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_stage_extra_items" DROP CONSTRAINT "FK_project_stage_extra_items_project"`);
        await queryRunner.query(`ALTER TABLE "project_stage_skips" DROP CONSTRAINT "FK_project_stage_skips_project"`);
        await queryRunner.query(`ALTER TABLE "project_stage_checks" DROP CONSTRAINT "FK_project_stage_checks_project"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_stage_extra_items_project"`);
        await queryRunner.query(`DROP TABLE "project_stage_extra_items"`);
        await queryRunner.query(`DROP TABLE "project_stage_skips"`);
        await queryRunner.query(`DROP TABLE "project_stage_checks"`);
    }

}
