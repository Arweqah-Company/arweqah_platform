import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * FR-286: two new team keys for the import buttons, `projects.costs.import` (budget items from a file) and `projects.payments.import_payments`
 * (payments from a file). Every project role that already adds budget items / edits payments gets the matching import key.
 */
const GRANTS: [string, string][] = [
    ['projects.costs.budget_add', 'projects.costs.import'],
    ['projects.payments.pays_edit', 'projects.payments.import_payments'],
];

export class ProjectImportKeys1800002400000 implements MigrationInterface {
    name = 'ProjectImportKeys1800002400000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const [has, gets] of GRANTS) {
            await queryRunner.query(`INSERT INTO "project_role_keys" ("role_id", "permission_key")
                SELECT "role_id", '${gets}' FROM "project_role_keys" WHERE "permission_key" = '${has}' ON CONFLICT DO NOTHING`);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "project_role_keys" WHERE "permission_key" IN (${GRANTS.map(([, gets]) => `'${gets}'`).join(', ')})`);
    }
}
