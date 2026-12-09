import { MigrationInterface, QueryRunner } from "typeorm";

/** Colours of plan rows (FR-266): the colour of a row, and the names a project gave its colours. */
export class PlanTones1799200000000 implements MigrationInterface {
    name = 'PlanTones1799200000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD "tone" character varying(8)`);
        await queryRunner.query(`ALTER TABLE "projects" ADD "plan_tone_names" jsonb NOT NULL DEFAULT '{}'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "plan_tone_names"`);
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP COLUMN "tone"`);
    }

}
