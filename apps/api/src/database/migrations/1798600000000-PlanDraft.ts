import { MigrationInterface, QueryRunner } from "typeorm";

/** The saved draft of a project's plan (FR-266). */
export class PlanDraft1798600000000 implements MigrationInterface {
    name = 'PlanDraft1798600000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_plan_drafts" ("project_id" uuid NOT NULL, "items" jsonb NOT NULL, "saved_by" uuid, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "saved_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c6932d7d087a2c36ac6d1573d09" PRIMARY KEY ("project_id"))`);
        await queryRunner.query(`ALTER TABLE "project_plan_drafts" ADD CONSTRAINT "FK_project_plan_drafts_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_plan_drafts" DROP CONSTRAINT "FK_project_plan_drafts_project"`);
        await queryRunner.query(`DROP TABLE "project_plan_drafts"`);
    }

}
