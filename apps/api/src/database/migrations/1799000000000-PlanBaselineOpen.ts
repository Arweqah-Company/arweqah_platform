import { MigrationInterface, QueryRunner } from "typeorm";

/** The baseline band of the plan (FR-266): the day the baseline was approved and the reason it was opened again (the state «open» fits the existing column). */
export class PlanBaselineOpen1799000000000 implements MigrationInterface {
    name = 'PlanBaselineOpen1799000000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "projects" ADD "plan_baseline_at" date`);
        await queryRunner.query(`ALTER TABLE "projects" ADD "plan_baseline_reason" character varying(500)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "plan_baseline_reason"`);
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "plan_baseline_at"`);
    }

}
