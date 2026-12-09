import { MigrationInterface, QueryRunner } from "typeorm";

/** A free note on every plan row (FR-266): the «Note» column of the plan table. */
export class PlanItemNote1799100000000 implements MigrationInterface {
    name = 'PlanItemNote1799100000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_plan_items" ADD "note" character varying(300) NOT NULL DEFAULT ''`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_plan_items" DROP COLUMN "note"`);
    }

}
