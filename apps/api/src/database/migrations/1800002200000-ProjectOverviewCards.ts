import { MigrationInterface, QueryRunner } from "typeorm";

const NEW_KEYS = ['view_next', 'view_last_report', 'view_documents', 'view_details'];

/**
 * FR-284: the project overview gets its remaining cards. `projects.about` holds the free text «Summary and goals» (max 4000, written by the
 * team role that holds `projects.overview.edit_summary`); four team keys (next 30 days, latest report, main documents, the details tab) go to
 * every project role that already reads the overview.
 */
export class ProjectOverviewCards1800002200000 implements MigrationInterface {
    name = 'ProjectOverviewCards1800002200000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "projects" ADD "about" text`);
        for (const key of NEW_KEYS) {
            await queryRunner.query(`INSERT INTO "project_role_keys" ("role_id", "permission_key")
                SELECT "role_id", 'projects.overview.${key}' FROM "project_role_keys"
                WHERE "permission_key" = 'projects.overview.view' ON CONFLICT DO NOTHING`);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "project_role_keys" WHERE "permission_key" IN (${NEW_KEYS.map((k) => `'projects.overview.${k}'`).join(', ')})`);
        await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "about"`);
    }
}
