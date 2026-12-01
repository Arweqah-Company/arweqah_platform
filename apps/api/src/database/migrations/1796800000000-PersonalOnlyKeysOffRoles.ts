import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `tickets.fix_live` is a personal key (FR-250, decision 596): only a named person holds it. Roles, groups of roles and groups of people
 * never carry it; the System Admin seed used to grant it with every key of the catalog. This removes any such grant (idempotent), after giving the key straight to the
 * startup administrator (the system-account employee, the owner) when they held it through a role, so the owner can still give it on to a named person.
 */
export class PersonalOnlyKeysOffRoles1796800000000 implements MigrationInterface {
    name = 'PersonalOnlyKeysOffRoles1796800000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `INSERT INTO "user_permissions" ("user_id", "permission_key", "scope")
             SELECT DISTINCT ur."user_id", 'tickets.fix_live', 'all' FROM "user_roles" ur
             JOIN "role_permissions" rp ON rp."role_id" = ur."role_id" AND rp."permission_key" = 'tickets.fix_live'
             JOIN "employees" e ON e."user_id" = ur."user_id" AND e."is_system_account" = true
             ON CONFLICT DO NOTHING`,
        );
        for (const table of ['role_permissions', 'role_group_permissions', 'user_group_permissions']) {
            await queryRunner.query(`DELETE FROM "${table}" WHERE "permission_key" = 'tickets.fix_live'`);
        }
    }

    public async down(): Promise<void> {
        // A removed grant is not restored: it was never meant to exist on a role or a group.
    }
}
