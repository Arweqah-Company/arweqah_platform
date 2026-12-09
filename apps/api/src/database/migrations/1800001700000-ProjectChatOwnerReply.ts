import { MigrationInterface, QueryRunner } from "typeorm";

/** The owner party answers a shared message of a project conversation from its portal (FR-277): a message may now have no team author, and says which side wrote it and, for the owner party, who. */
export class ProjectChatOwnerReply1800001700000 implements MigrationInterface {
    name = 'ProjectChatOwnerReply1800001700000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_thread_messages" ALTER COLUMN "author_user_id" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" ADD "side" character varying(8) NOT NULL DEFAULT 'team'`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" ADD "author_stakeholder_id" uuid`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" ADD "author_name" character varying(200)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "project_thread_messages" WHERE "side" = 'owner'`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" DROP COLUMN "author_name"`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" DROP COLUMN "author_stakeholder_id"`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" DROP COLUMN "side"`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" ALTER COLUMN "author_user_id" SET NOT NULL`);
    }
}
