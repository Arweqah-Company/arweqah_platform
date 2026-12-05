import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectBudgetLines1799600000000 implements MigrationInterface {
    name = 'ProjectBudgetLines1799600000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_budget_lines" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "deliverable_id" uuid NOT NULL, "expense_item_id" uuid NOT NULL, "description" character varying(300) NOT NULL DEFAULT '', "planned" numeric(14,2) NOT NULL, "expected_on" date, "beneficiary" character varying(200) NOT NULL DEFAULT '', "stage" character varying(12) NOT NULL DEFAULT 'planned', "spent" numeric(14,2), "created_by" uuid, CONSTRAINT "PK_9494a8f4baf5faf845ea0eee491" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_budget_lines_project" ON "project_budget_lines"  ("project_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_budget_lines_deliverable_item" ON "project_budget_lines"  ("deliverable_id", "expense_item_id") `);
        await queryRunner.query(`ALTER TABLE "project_budget_lines" ADD CONSTRAINT "FK_project_budget_lines_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_budget_lines" ADD CONSTRAINT "FK_project_budget_lines_deliverable" FOREIGN KEY ("deliverable_id") REFERENCES "project_plan_items"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_budget_lines" ADD CONSTRAINT "FK_project_budget_lines_item" FOREIGN KEY ("expense_item_id") REFERENCES "expense_categories"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_budget_lines" DROP CONSTRAINT "FK_project_budget_lines_item"`);
        await queryRunner.query(`ALTER TABLE "project_budget_lines" DROP CONSTRAINT "FK_project_budget_lines_deliverable"`);
        await queryRunner.query(`ALTER TABLE "project_budget_lines" DROP CONSTRAINT "FK_project_budget_lines_project"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_budget_lines_deliverable_item"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_budget_lines_project"`);
        await queryRunner.query(`DROP TABLE "project_budget_lines"`);
    }

}
