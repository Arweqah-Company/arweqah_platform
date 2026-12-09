import { MigrationInterface, QueryRunner } from 'typeorm';

export class ProjectRequestOwnerMessages1800000600000 implements MigrationInterface {
    name = 'ProjectRequestOwnerMessages1800000600000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_request_messages" ADD "author_stakeholder_id" uuid`);
        await queryRunner.query(`ALTER TABLE "project_request_messages" ADD "author_name" character varying(200)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_request_messages" DROP COLUMN "author_name"`);
        await queryRunner.query(`ALTER TABLE "project_request_messages" DROP COLUMN "author_stakeholder_id"`);
    }
}
