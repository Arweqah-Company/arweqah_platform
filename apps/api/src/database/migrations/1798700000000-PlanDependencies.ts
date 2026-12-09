import { MigrationInterface, QueryRunner } from "typeorm";

/** Plan dependencies (FR-266): the link table between two plan items (type FS/SS/FF/SF, lag in days) and the project plan date mode (manual / auto). */
export class PlanDependencies1798700000000 implements MigrationInterface {
    name = 'PlanDependencies1798700000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_plan_dependencies" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "item_id" uuid NOT NULL, "predecessor_id" uuid NOT NULL, "type" character varying(2) NOT NULL DEFAULT 'FS', "lag" smallint NOT NULL DEFAULT '0', CONSTRAINT "UQ_project_plan_dependencies_pair" UNIQUE ("item_id", "predecessor_id"), CONSTRAINT "PK_946220b3973ea64ffb3580794aa" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_plan_dependencies_project" ON "project_plan_dependencies"  ("project_id") `);
        await queryRunner.query(`ALTER TABLE "projects" ADD "plan_date_mode" character varying(10) NOT NULL DEFAULT 'manual'`);
        await queryRunner.query(`ALTER TABLE "project_plan_dependencies" ADD CONSTRAINT "FK_project_plan_dependencies_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_plan_dependencies" ADD CONSTRAINT "FK_project_plan_dependencies_item" FOREIGN KEY ("item_id") REFERENCES "project_plan_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_plan_dependencies" ADD CONSTRAINT "FK_project_plan_dependencies_predecessor" FOREIGN KEY ("predecessor_id") REFERENCES "project_plan_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_plan_dependencies" DROP CONSTRAINT "FK_project_plan_dependencies_predecessor"`);
        await queryRunner.query(`ALTER TABLE "project_plan_dependencies" DROP CONSTRAINT "FK_project_plan_dependencies_item"`);
        await queryRunner.query(`ALTER TABLE "project_plan_dependencies" DROP CONSTRAINT "FK_project_plan_dependencies_project"`);
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "plan_date_mode"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_plan_dependencies_project"`);
        await queryRunner.query(`DROP TABLE "project_plan_dependencies"`);
    }

}
