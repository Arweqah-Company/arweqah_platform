import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * FR-283: the list of entry corrections of agreed values moves from a platform page into each project's settings (a tab with two team keys).
 * Every project role that may export the project log gets the tab and its export; the platform keys `projects.corrections.view|export` and the page
 * `project-corrections` of «Page visibility» are removed.
 */
export class ProjectCorrectionsInsideSettings1800002100000 implements MigrationInterface {
    name = 'ProjectCorrectionsInsideSettings1800002100000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const key of ['tab_corrections', 'corrections_export']) {
            await queryRunner.query(`INSERT INTO "project_role_keys" ("role_id", "permission_key")
                SELECT "role_id", 'projects.psettings.${key}' FROM "project_role_keys"
                WHERE "permission_key" = 'projects.psettings.log_export' ON CONFLICT DO NOTHING`);
        }
        for (const table of ['role_permissions', 'role_group_permissions', 'user_group_permissions', 'user_permissions']) {
            await queryRunner.query(`DELETE FROM "${table}" WHERE "permission_key" IN ('projects.corrections.view', 'projects.corrections.export')`);
        }
        await queryRunner.query(`DELETE FROM "page_visibility_rules" WHERE "page_key" = 'project-corrections'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "project_role_keys" WHERE "permission_key" IN ('projects.psettings.tab_corrections', 'projects.psettings.corrections_export')`);
    }
}
