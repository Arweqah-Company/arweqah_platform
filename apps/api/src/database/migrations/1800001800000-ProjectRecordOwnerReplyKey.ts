import { MigrationInterface, QueryRunner } from "typeorm";

/** The key that records the owner party's answer for it is renamed to say so (one key for one meaning): every project role that held `respond` holds `record_owner_reply`. */
export class ProjectRecordOwnerReplyKey1800001800000 implements MigrationInterface {
    name = 'ProjectRecordOwnerReplyKey1800001800000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`INSERT INTO "project_role_keys" ("role_id", "permission_key")
            SELECT "role_id", 'projects.requests.record_owner_reply' FROM "project_role_keys"
            WHERE "permission_key" = 'projects.requests.respond' ON CONFLICT DO NOTHING`);
        await queryRunner.query(`DELETE FROM "project_role_keys" WHERE "permission_key" = 'projects.requests.respond'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`INSERT INTO "project_role_keys" ("role_id", "permission_key")
            SELECT "role_id", 'projects.requests.respond' FROM "project_role_keys"
            WHERE "permission_key" = 'projects.requests.record_owner_reply' ON CONFLICT DO NOTHING`);
        await queryRunner.query(`DELETE FROM "project_role_keys" WHERE "permission_key" = 'projects.requests.record_owner_reply'`);
    }
}
