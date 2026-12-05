import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectRequestNotices1799500000000 implements MigrationInterface {
    name = 'ProjectRequestNotices1799500000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_requests" ADD "reminded_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "project_requests" ADD "due_day_notified_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "project_requests" ADD "overdue_notified_at" TIMESTAMP WITH TIME ZONE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_requests" DROP COLUMN "overdue_notified_at"`);
        await queryRunner.query(`ALTER TABLE "project_requests" DROP COLUMN "due_day_notified_at"`);
        await queryRunner.query(`ALTER TABLE "project_requests" DROP COLUMN "reminded_at"`);
    }

}
