import { MigrationInterface, QueryRunner } from "typeorm";

export class DropBeneficiariesKey1800001100000 implements MigrationInterface {
    name = 'DropBeneficiariesKey1800001100000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Decision 723: the beneficiaries tab has no screen and is not described yet, so its key goes.
        await queryRunner.query(`DELETE FROM "project_role_keys" WHERE "permission_key" = 'projects.targets.view_beneficiaries'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`INSERT INTO "project_role_keys" ("role_id", "permission_key")
            SELECT "role_id", 'projects.targets.view_beneficiaries' FROM "project_role_keys" WHERE "permission_key" = 'projects.targets.view' ON CONFLICT DO NOTHING`);
    }
}
