import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Modules switched off for everyone from «Page visibility» (FR-282): the table `disabled_modules` (no row = the module is on) and the key
 * `pages.manage_modules`, given to the roles that already hold `pages.manage` (scope `all`), only where a role lacks it.
 */
export class DisabledModules1800002000000 implements MigrationInterface {
    name = 'DisabledModules1800002000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "disabled_modules" ("module_key" character varying(40) NOT NULL, "disabled_by" uuid, "disabled_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_disabled_modules" PRIMARY KEY ("module_key"))`);
        await queryRunner.query(`ALTER TABLE "disabled_modules" ADD CONSTRAINT "FK_disabled_modules_user" FOREIGN KEY ("disabled_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`
            INSERT INTO role_permissions (role_id, permission_key, scope)
            SELECT p.role_id, 'pages.manage_modules', 'all' FROM role_permissions p WHERE p.permission_key = 'pages.manage'
            AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = p.role_id AND x.permission_key = 'pages.manage_modules')`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM role_permissions WHERE permission_key = 'pages.manage_modules'`);
        await queryRunner.query(`ALTER TABLE "disabled_modules" DROP CONSTRAINT "FK_disabled_modules_user"`);
        await queryRunner.query(`DROP TABLE "disabled_modules"`);
    }
}
