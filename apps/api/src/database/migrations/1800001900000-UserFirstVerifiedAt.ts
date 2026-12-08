import { MigrationInterface, QueryRunner } from "typeorm";

/** When a person first completed the code step (app code, e-mailed code or backup code): after that the sign-in no longer shows the «first time» screen. Existing people are filled from the sessions that were verified. */
export class UserFirstVerifiedAt1800001900000 implements MigrationInterface {
    name = 'UserFirstVerifiedAt1800001900000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ADD "first_verified_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`UPDATE "users" u SET "first_verified_at" = s."first" FROM (
            SELECT "user_id", MIN("mfa_verified_at") AS "first" FROM "auth_sessions" WHERE "mfa_verified_at" IS NOT NULL GROUP BY "user_id") s
            WHERE s."user_id" = u."id"`);
        await queryRunner.query(`UPDATE "users" u SET "first_verified_at" = a."first" FROM (
            SELECT "actor_id", MIN("created_at") AS "first" FROM "audit_logs" WHERE "action" = 'auth.mfa.verified' GROUP BY "actor_id") a
            WHERE a."actor_id" = u."id" AND u."first_verified_at" IS NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "first_verified_at"`);
    }
}
