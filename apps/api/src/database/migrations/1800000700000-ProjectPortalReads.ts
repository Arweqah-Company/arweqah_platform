import { MigrationInterface, QueryRunner } from 'typeorm';

export class ProjectPortalReads1800000700000 implements MigrationInterface {
    name = 'ProjectPortalReads1800000700000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_portal_reads" ("stakeholder_id" uuid NOT NULL, "request_id" uuid NOT NULL, "read_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_b844e3d8f1d78374bbb875647cd" PRIMARY KEY ("stakeholder_id", "request_id"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "project_portal_reads"`);
    }
}
