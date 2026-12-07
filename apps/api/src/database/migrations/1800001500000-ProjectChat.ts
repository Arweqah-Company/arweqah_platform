import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectChat1800001500000 implements MigrationInterface {
    name = 'ProjectChat1800001500000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_threads" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "project_id" uuid NOT NULL, "record_id" uuid, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_e8360b7fcffa2a50ce833fc8cab" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_threads_project_record" ON "project_threads"  ("project_id", "record_id") `);
        await queryRunner.query(`CREATE TABLE "project_thread_messages" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "thread_id" uuid NOT NULL, "parent_id" uuid, "author_user_id" uuid NOT NULL, "body" text NOT NULL DEFAULT '', "shared_with_owner" boolean NOT NULL DEFAULT false, "edited" boolean NOT NULL DEFAULT false, "deleted" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_e1d3e69f7a23cfc9c240808a62b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_thread_messages_thread" ON "project_thread_messages"  ("thread_id") `);
        await queryRunner.query(`CREATE TABLE "project_thread_message_files" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "message_id" uuid NOT NULL, "file_id" uuid NOT NULL, "name" character varying(250) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_bea990e2f58093fb80120e3e7e0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_thread_message_files_message" ON "project_thread_message_files"  ("message_id") `);
        await queryRunner.query(`CREATE TABLE "project_thread_mentions" ("message_id" uuid NOT NULL, "user_id" uuid NOT NULL, CONSTRAINT "PK_53cf3505c5d223c44208a33e3ae" PRIMARY KEY ("message_id", "user_id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_thread_mentions_user" ON "project_thread_mentions"  ("user_id") `);
        await queryRunner.query(`CREATE TABLE "project_thread_reads" ("thread_id" uuid NOT NULL, "user_id" uuid NOT NULL, "read_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_a64c83e090ce3e5e413813f09e0" PRIMARY KEY ("thread_id", "user_id"))`);
        await queryRunner.query(`ALTER TABLE "project_threads" ADD CONSTRAINT "FK_project_threads_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_threads" ADD CONSTRAINT "FK_project_threads_record" FOREIGN KEY ("record_id") REFERENCES "project_records"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" ADD CONSTRAINT "FK_project_thread_messages_thread" FOREIGN KEY ("thread_id") REFERENCES "project_threads"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" ADD CONSTRAINT "FK_project_thread_messages_parent" FOREIGN KEY ("parent_id") REFERENCES "project_thread_messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" ADD CONSTRAINT "FK_project_thread_messages_author" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_thread_message_files" ADD CONSTRAINT "FK_project_thread_message_files_message" FOREIGN KEY ("message_id") REFERENCES "project_thread_messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_thread_message_files" ADD CONSTRAINT "FK_project_thread_message_files_file" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_thread_mentions" ADD CONSTRAINT "FK_project_thread_mentions_message" FOREIGN KEY ("message_id") REFERENCES "project_thread_messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_thread_mentions" ADD CONSTRAINT "FK_project_thread_mentions_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_thread_reads" ADD CONSTRAINT "FK_project_thread_reads_thread" FOREIGN KEY ("thread_id") REFERENCES "project_threads"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_thread_reads" ADD CONSTRAINT "FK_project_thread_reads_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_thread_reads" DROP CONSTRAINT "FK_project_thread_reads_user"`);
        await queryRunner.query(`ALTER TABLE "project_thread_reads" DROP CONSTRAINT "FK_project_thread_reads_thread"`);
        await queryRunner.query(`ALTER TABLE "project_thread_mentions" DROP CONSTRAINT "FK_project_thread_mentions_user"`);
        await queryRunner.query(`ALTER TABLE "project_thread_mentions" DROP CONSTRAINT "FK_project_thread_mentions_message"`);
        await queryRunner.query(`ALTER TABLE "project_thread_message_files" DROP CONSTRAINT "FK_project_thread_message_files_file"`);
        await queryRunner.query(`ALTER TABLE "project_thread_message_files" DROP CONSTRAINT "FK_project_thread_message_files_message"`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" DROP CONSTRAINT "FK_project_thread_messages_author"`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" DROP CONSTRAINT "FK_project_thread_messages_parent"`);
        await queryRunner.query(`ALTER TABLE "project_thread_messages" DROP CONSTRAINT "FK_project_thread_messages_thread"`);
        await queryRunner.query(`ALTER TABLE "project_threads" DROP CONSTRAINT "FK_project_threads_record"`);
        await queryRunner.query(`ALTER TABLE "project_threads" DROP CONSTRAINT "FK_project_threads_project"`);
        await queryRunner.query(`DROP TABLE "project_thread_reads"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_thread_mentions_user"`);
        await queryRunner.query(`DROP TABLE "project_thread_mentions"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_thread_message_files_message"`);
        await queryRunner.query(`DROP TABLE "project_thread_message_files"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_thread_messages_thread"`);
        await queryRunner.query(`DROP TABLE "project_thread_messages"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_threads_project_record"`);
        await queryRunner.query(`DROP TABLE "project_threads"`);
    }

}
