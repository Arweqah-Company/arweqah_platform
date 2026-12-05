import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectRequestMessages1799400000000 implements MigrationInterface {
    name = 'ProjectRequestMessages1799400000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_request_messages" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "request_id" uuid NOT NULL, "parent_id" uuid, "author_user_id" uuid, "side" character varying(8) NOT NULL DEFAULT 'team', "body" text NOT NULL DEFAULT '', "edited" boolean NOT NULL DEFAULT false, "deleted" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d966adec03213459f00ca51c557" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_request_messages_request" ON "project_request_messages"  ("request_id") `);
        await queryRunner.query(`CREATE TABLE "project_request_message_files" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "message_id" uuid NOT NULL, "file_id" uuid NOT NULL, "name" character varying(250) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_26c15ab23ee26e3e2871b674d98" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_request_message_files_message" ON "project_request_message_files"  ("message_id") `);
        await queryRunner.query(`CREATE TABLE "project_request_message_likes" ("message_id" uuid NOT NULL, "user_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_eb0f863fe7f2704ba7ea1984798" PRIMARY KEY ("message_id", "user_id"))`);
        await queryRunner.query(`ALTER TABLE "project_request_messages" ADD CONSTRAINT "FK_project_request_messages_request" FOREIGN KEY ("request_id") REFERENCES "project_requests"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_request_messages" ADD CONSTRAINT "FK_project_request_messages_parent" FOREIGN KEY ("parent_id") REFERENCES "project_request_messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_request_message_files" ADD CONSTRAINT "FK_project_request_message_files_message" FOREIGN KEY ("message_id") REFERENCES "project_request_messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_request_message_files" ADD CONSTRAINT "FK_project_request_message_files_file" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_request_message_likes" ADD CONSTRAINT "FK_project_request_message_likes_message" FOREIGN KEY ("message_id") REFERENCES "project_request_messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_request_message_likes" DROP CONSTRAINT "FK_project_request_message_likes_message"`);
        await queryRunner.query(`ALTER TABLE "project_request_message_files" DROP CONSTRAINT "FK_project_request_message_files_file"`);
        await queryRunner.query(`ALTER TABLE "project_request_message_files" DROP CONSTRAINT "FK_project_request_message_files_message"`);
        await queryRunner.query(`ALTER TABLE "project_request_messages" DROP CONSTRAINT "FK_project_request_messages_parent"`);
        await queryRunner.query(`ALTER TABLE "project_request_messages" DROP CONSTRAINT "FK_project_request_messages_request"`);
        await queryRunner.query(`DROP TABLE "project_request_message_likes"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_request_message_files_message"`);
        await queryRunner.query(`DROP TABLE "project_request_message_files"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_request_messages_request"`);
        await queryRunner.query(`DROP TABLE "project_request_messages"`);
    }

}
