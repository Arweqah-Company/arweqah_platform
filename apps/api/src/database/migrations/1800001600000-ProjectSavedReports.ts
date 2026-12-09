import { MigrationInterface, QueryRunner } from "typeorm";

/** The custom report builder (FR-278): the table of reports saved by name, and the four new team keys for the project roles that already exist (the builder tab for whoever can read the reports, the other three for whoever can create them). */
export class ProjectSavedReports1800001600000 implements MigrationInterface {
    name = 'ProjectSavedReports1800001600000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_saved_reports" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "name" character varying(120) NOT NULL, "definition" jsonb NOT NULL, "shared" boolean NOT NULL DEFAULT false, "created_by" uuid, CONSTRAINT "PK_project_saved_reports" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_saved_reports_project" ON "project_saved_reports" ("project_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_saved_reports_name" ON "project_saved_reports" ("project_id", lower(btrim("name")))`);
        await queryRunner.query(`ALTER TABLE "project_saved_reports" ADD CONSTRAINT "FK_project_saved_reports_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_saved_reports" ADD CONSTRAINT "FK_project_saved_reports_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`INSERT INTO "project_role_keys" ("role_id", "permission_key") SELECT "role_id", 'projects.reports.builder' FROM "project_role_keys" WHERE "permission_key" = 'projects.reports.view' ON CONFLICT DO NOTHING`);
        for (const key of ['builder_save', 'builder_delete', 'builder_share']) {
            await queryRunner.query(`INSERT INTO "project_role_keys" ("role_id", "permission_key") SELECT "role_id", 'projects.reports.${key}' FROM "project_role_keys" WHERE "permission_key" = 'projects.reports.create' ON CONFLICT DO NOTHING`);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "project_role_keys" WHERE "permission_key" IN ('projects.reports.builder', 'projects.reports.builder_save', 'projects.reports.builder_delete', 'projects.reports.builder_share')`);
        await queryRunner.query(`ALTER TABLE "project_saved_reports" DROP CONSTRAINT "FK_project_saved_reports_created_by"`);
        await queryRunner.query(`ALTER TABLE "project_saved_reports" DROP CONSTRAINT "FK_project_saved_reports_project"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_saved_reports_name"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_saved_reports_project"`);
        await queryRunner.query(`DROP TABLE "project_saved_reports"`);
    }

}
