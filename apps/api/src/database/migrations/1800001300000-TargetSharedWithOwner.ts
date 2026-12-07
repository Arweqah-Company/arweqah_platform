import { MigrationInterface, QueryRunner } from "typeorm";

/** A target can be shown to the owner party one by one (FR-274): the flag `shared_with_owner`, off until the team switches it on. */
export class TargetSharedWithOwner1800001300000 implements MigrationInterface {
    name = 'TargetSharedWithOwner1800001300000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_targets" ADD "shared_with_owner" boolean NOT NULL DEFAULT false`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_targets" DROP COLUMN "shared_with_owner"`);
    }

}
