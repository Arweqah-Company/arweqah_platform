import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectChangeNoCategory1799900000000 implements MigrationInterface {
    name = 'ProjectChangeNoCategory1799900000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_change_requests" DROP COLUMN "category"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_change_requests" ADD "category" character varying(14) NOT NULL DEFAULT 'commercial'`);
    }

}
