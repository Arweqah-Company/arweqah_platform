import { MigrationInterface, QueryRunner } from "typeorm";

/** Working-days calendar of a project's plan (FR-266): the working weekdays (Sunday to Thursday by default) and the holidays, on the project; durations, lags and float count only these days. */
export class PlanCalendar1798900000000 implements MigrationInterface {
    name = 'PlanCalendar1798900000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "projects" ADD "plan_work_days" smallint array NOT NULL DEFAULT '{0,1,2,3,4}'`);
        await queryRunner.query(`ALTER TABLE "projects" ADD "plan_holidays" jsonb NOT NULL DEFAULT '[]'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "plan_holidays"`);
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "plan_work_days"`);
    }

}
