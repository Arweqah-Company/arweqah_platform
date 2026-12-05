import { MigrationInterface, QueryRunner } from "typeorm";

/** Files and links under the document types of a project (FR-265). */
export class ProjectFiles1798200000000 implements MigrationInterface {
    name = 'ProjectFiles1798200000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_file_entries" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "project_id" uuid NOT NULL, "doc_code" character varying(10) NOT NULL, "kind" character varying(8) NOT NULL, "file_id" uuid, "url" character varying(500), "name" character varying(250) NOT NULL, "added_by" uuid, CONSTRAINT "PK_1007e734520765d0ee0c1c17f0a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_file_entries_project_doc" ON "project_file_entries"  ("project_id") `);
        await queryRunner.query(`ALTER TABLE "project_file_entries" ADD CONSTRAINT "FK_project_file_entries_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_file_entries" ADD CONSTRAINT "FK_project_file_entries_file" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_file_entries" DROP CONSTRAINT "FK_project_file_entries_file"`);
        await queryRunner.query(`ALTER TABLE "project_file_entries" DROP CONSTRAINT "FK_project_file_entries_project"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_file_entries_project_doc"`);
        await queryRunner.query(`DROP TABLE "project_file_entries"`);
    }

}
