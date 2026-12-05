import { MigrationInterface, QueryRunner } from "typeorm";

/** Plan baseline cycle and constraints (FR-266): baseline dates, actual dates, «not earlier than» and the binding date on each plan item; the baseline state and the data date on the project. */
export class PlanBaseline1798800000000 implements MigrationInterface {
    name = 'PlanBaseline1798800000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD "actual_start" date`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD "actual_end" date`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD "no_earlier_than" date`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD "binding_date" date`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD "baseline_start" date`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD "baseline_end" date`);
        await queryRunner.query(`ALTER TABLE "projects" ADD "plan_baseline_state" character varying(12) NOT NULL DEFAULT 'none'`);
        await queryRunner.query(`ALTER TABLE "projects" ADD "plan_data_date" date`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "plan_data_date"`);
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "plan_baseline_state"`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP COLUMN "baseline_end"`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP COLUMN "baseline_start"`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP COLUMN "binding_date"`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP COLUMN "no_earlier_than"`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP COLUMN "actual_end"`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP COLUMN "actual_start"`);
    }

}
