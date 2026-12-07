import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectReports1800001400000 implements MigrationInterface {
    name = 'ProjectReports1800001400000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."UQ_project_stage_templates_name"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_document_types_name"`);
        await queryRunner.query(`CREATE TABLE "project_reports" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "number" integer NOT NULL, "period_from" date NOT NULL, "period_to" date NOT NULL, "declared_status" character varying(12) NOT NULL, "summary" text NOT NULL DEFAULT '', "state" character varying(8) NOT NULL DEFAULT 'draft', "shared_with_owner" boolean NOT NULL DEFAULT false, "sections" jsonb NOT NULL DEFAULT '{}', "snapshot" jsonb, "issued_at" TIMESTAMP WITH TIME ZONE, "issued_by" uuid, "corrects_report_id" uuid, "created_by" uuid, CONSTRAINT "PK_65d06e7a71c0ea2d9badaaeace2" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_reports_number" ON "project_reports"  ("project_id", "number") `);
        await queryRunner.query(`CREATE TABLE "project_report_settings" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "frequency" character varying(10) NOT NULL DEFAULT 'weekly', "owner_detail" character varying(10) NOT NULL DEFAULT 'summary', "owner_sections" jsonb NOT NULL DEFAULT '["changes","upcoming"]', "thresholds" jsonb NOT NULL DEFAULT '{"onTrackGap":5,"atRiskGap":15,"onTrackLate":10,"atRiskLate":25}', CONSTRAINT "PK_335fea98fba6e9f8bdf4e7bbddc" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_report_settings_project" ON "project_report_settings"  ("project_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_stage_templates_name" ON "project_stage_templates"  ("name") WHERE deleted_at IS NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_document_types_name" ON "project_document_types"  ("name") WHERE deleted_at IS NULL`);
        await queryRunner.query(`ALTER TABLE "project_reports" ADD CONSTRAINT "FK_project_reports_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_report_settings" ADD CONSTRAINT "FK_project_report_settings_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_report_settings" DROP CONSTRAINT "FK_project_report_settings_project"`);
        await queryRunner.query(`ALTER TABLE "project_reports" DROP CONSTRAINT "FK_project_reports_project"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_document_types_name"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_stage_templates_name"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_report_settings_project"`);
        await queryRunner.query(`DROP TABLE "project_report_settings"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_reports_number"`);
        await queryRunner.query(`DROP TABLE "project_reports"`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_document_types_name" ON "project_document_types" USING btree ("main_section", "name") WHERE (deleted_at IS NULL)`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_stage_templates_name" ON "project_stage_templates" USING btree ("stage", "name") WHERE (deleted_at IS NULL)`);
    }

}
