import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Follow-up of PersonalOnlyKeysOffRoles (FR-250, decisions 596 and 598). That migration gave `tickets.fix_live` straight to the owner only when the owner
 * held it through a role; when no role held it (or only a non-system role did) and the owner already existed, the seed skipped the grant, so nobody could
 * ever hold or hand on the key. This gives every personal-only key straight to the system-account employee (the owner), idempotent. The seed repairs it
 * the same way for an existing owner. The applied migration is left as it ran.
 */
export class PersonalOnlyKeysToOwner1796900000000 implements MigrationInterface {
    name = 'PersonalOnlyKeysToOwner1796900000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `INSERT INTO "user_permissions" ("user_id", "permission_key", "scope")
             SELECT e."user_id", 'tickets.fix_live', 'all' FROM "employees" e
             WHERE e."is_system_account" = true AND e."user_id" IS NOT NULL
             ON CONFLICT DO NOTHING`,
        );
    }

    public async down(): Promise<void> {
        // A grant to the owner is not taken back: the owner is who may hand the key on.
    }
}
