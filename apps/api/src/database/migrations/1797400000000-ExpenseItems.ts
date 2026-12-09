import { MigrationInterface, QueryRunner } from "typeorm";

/** Project management, phase 1 (FR-261): the table `expense_categories` (the expense catalog: stamp, group, item; one for all projects). */
export class ExpenseItems1797400000000 implements MigrationInterface {
    name = 'ExpenseItems1797400000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "expense_categories" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "parent_id" uuid, "level" smallint NOT NULL, "name" character varying(200) NOT NULL, "seq" integer NOT NULL, "code" character varying(40) NOT NULL, CONSTRAINT "UQ_expense_categories_code" UNIQUE ("code"), CONSTRAINT "PK_d0ef31e189d9523461215b62775" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_expense_categories_parent" ON "expense_categories"  ("parent_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_expense_categories_name_stamp" ON "expense_categories"  ("name") WHERE deleted_at IS NULL AND parent_id IS NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_expense_categories_name_child" ON "expense_categories"  ("parent_id", "name") WHERE deleted_at IS NULL AND parent_id IS NOT NULL`);
        await queryRunner.query(`ALTER TABLE "expense_categories" ADD CONSTRAINT "FK_expense_categories_parent" FOREIGN KEY ("parent_id") REFERENCES "expense_categories"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "expense_categories" DROP CONSTRAINT "FK_expense_categories_parent"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_expense_categories_name_child"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_expense_categories_name_stamp"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_expense_categories_parent"`);
        await queryRunner.query(`DROP TABLE "expense_categories"`);
    }

}
