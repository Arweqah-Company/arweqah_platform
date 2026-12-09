import { MigrationInterface, QueryRunner } from "typeorm";

/** «Required» of a document type changed for one project (FR-265). */
export class DocRequired1798400000000 implements MigrationInterface {
    name = 'DocRequired1798400000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_document_required" ("project_id" uuid NOT NULL, "doc_code" character varying(10) NOT NULL, "required" boolean NOT NULL, CONSTRAINT "PK_b4aa1387a4df7754b35a3909ea1" PRIMARY KEY ("project_id", "doc_code"))`);
        await queryRunner.query(`ALTER TABLE "project_document_required" ADD CONSTRAINT "FK_project_document_required_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_document_required" DROP CONSTRAINT "FK_project_document_required_project"`);
        await queryRunner.query(`DROP TABLE "project_document_required"`);
    }

}
