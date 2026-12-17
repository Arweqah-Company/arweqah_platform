import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * FR-287: a payment is written by its amount before tax (SAR), so the payments can be added up to the contract value to the halala.
 * `amount` is the written value; `percent` stays as the share worked out from it. Payments saved by percent before are given
 * `amount = percent × contract value ÷ 100` (two decimals); a payment on a project with no contract keeps a null amount until it is saved again.
 */
export class ProjectPaymentAmount1800002500000 implements MigrationInterface {
    name = 'ProjectPaymentAmount1800002500000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_payments" ADD "amount" numeric(16,2)`);
        await queryRunner.query(`UPDATE "project_payments" p SET "amount" = ROUND(p."percent" * c."value" / 100, 2)
            FROM "project_contracts" c WHERE c."project_id" = p."project_id"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_payments" DROP COLUMN "amount"`);
    }
}
