import { MigrationInterface, QueryRunner } from "typeorm";

/** Project management, phase 1 (FR-259): the table `project_document_types` (the catalog of document types uploaded inside every project). */
export class ProjectDocuments1797200000000 implements MigrationInterface {
    name = 'ProjectDocuments1797200000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_document_types" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "main_section" smallint NOT NULL, "seq" integer NOT NULL, "name" character varying(200) NOT NULL, "description" character varying(500), "required" boolean NOT NULL DEFAULT false, CONSTRAINT "UQ_project_document_types_code" UNIQUE ("main_section", "seq"), CONSTRAINT "PK_project_document_types" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_document_types_name" ON "project_document_types" ("main_section", "name") WHERE deleted_at IS NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."UQ_project_document_types_name"`);
        await queryRunner.query(`DROP TABLE "project_document_types"`);
    }

}
