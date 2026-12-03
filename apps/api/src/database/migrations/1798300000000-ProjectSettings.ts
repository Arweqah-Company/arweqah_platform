import { MigrationInterface, QueryRunner } from "typeorm";

/** Project settings (FR-265): last plan level, hidden sections, billing path, and who deleted a stakeholder or a file. */
export class ProjectSettings1798300000000 implements MigrationInterface {
    name = 'ProjectSettings1798300000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_invoice_settings" ("project_id" uuid NOT NULL, "stage_order" jsonb NOT NULL, "effective_from" date, "issue_days" integer NOT NULL DEFAULT '3', "cert_alert_days" integer NOT NULL DEFAULT '30', CONSTRAINT "PK_35d5a1e5eabbf71d423fd0d8836" PRIMARY KEY ("project_id"))`);
        await queryRunner.query(`ALTER TABLE "project_stakeholders" ADD "deleted_by" uuid`);
        await queryRunner.query(`ALTER TABLE "project_file_entries" ADD "deleted_by" uuid`);
        await queryRunner.query(`ALTER TABLE "projects" ADD "plan_last_level" smallint NOT NULL DEFAULT '3'`);
        await queryRunner.query(`ALTER TABLE "projects" ADD "hidden_sections" jsonb NOT NULL DEFAULT '[]'`);
        await queryRunner.query(`ALTER TABLE "project_invoice_settings" ADD CONSTRAINT "FK_project_invoice_settings_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_invoice_settings" DROP CONSTRAINT "FK_project_invoice_settings_project"`);
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "hidden_sections"`);
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "plan_last_level"`);
        await queryRunner.query(`ALTER TABLE "project_file_entries" DROP COLUMN "deleted_by"`);
        await queryRunner.query(`ALTER TABLE "project_stakeholders" DROP COLUMN "deleted_by"`);
        await queryRunner.query(`DROP TABLE "project_invoice_settings"`);
    }

}
