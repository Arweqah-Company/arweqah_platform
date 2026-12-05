import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectRequests1799300000000 implements MigrationInterface {
    name = 'ProjectRequests1799300000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_requests" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "project_id" uuid NOT NULL, "seq" integer NOT NULL, "type" character varying(8) NOT NULL, "origin" character varying(8) NOT NULL DEFAULT 'team', "priority" character varying(8) NOT NULL DEFAULT 'medium', "title" character varying(200) NOT NULL, "description" text NOT NULL DEFAULT '', "due_at" TIMESTAMP WITH TIME ZONE NOT NULL, "due_reason" character varying(500) NOT NULL DEFAULT '', "step" smallint NOT NULL DEFAULT '0', "cancelled" boolean NOT NULL DEFAULT false, "shared_with_owner" boolean NOT NULL DEFAULT true, "rejected_by_owner" boolean NOT NULL DEFAULT false, "assignee_user_id" uuid, "created_by" uuid, "deleted_by" uuid, CONSTRAINT "PK_823e3ef5750d70abfbb943ee4ff" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_requests_project_seq" ON "project_requests"  ("project_id", "seq") `);
        await queryRunner.query(`CREATE TABLE "project_request_actions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "request_id" uuid NOT NULL, "actor_user_id" uuid, "action" character varying(20) NOT NULL, "params" jsonb NOT NULL DEFAULT '{}', "side" character varying(8) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a333e7573f610231b363d50868e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_request_actions_request" ON "project_request_actions"  ("request_id") `);
        await queryRunner.query(`CREATE TABLE "project_request_files" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "request_id" uuid NOT NULL, "file_id" uuid NOT NULL, "name" character varying(250) NOT NULL, "added_by" uuid, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_24c90c59179dba51fe2652f980f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_request_files_request" ON "project_request_files"  ("request_id") `);
        await queryRunner.query(`ALTER TABLE "project_requests" ADD CONSTRAINT "FK_project_requests_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_request_actions" ADD CONSTRAINT "FK_project_request_actions_request" FOREIGN KEY ("request_id") REFERENCES "project_requests"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_request_files" ADD CONSTRAINT "FK_project_request_files_request" FOREIGN KEY ("request_id") REFERENCES "project_requests"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_request_files" ADD CONSTRAINT "FK_project_request_files_file" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_request_files" DROP CONSTRAINT "FK_project_request_files_file"`);
        await queryRunner.query(`ALTER TABLE "project_request_files" DROP CONSTRAINT "FK_project_request_files_request"`);
        await queryRunner.query(`ALTER TABLE "project_request_actions" DROP CONSTRAINT "FK_project_request_actions_request"`);
        await queryRunner.query(`ALTER TABLE "project_requests" DROP CONSTRAINT "FK_project_requests_project"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_request_files_request"`);
        await queryRunner.query(`DROP TABLE "project_request_files"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_request_actions_request"`);
        await queryRunner.query(`DROP TABLE "project_request_actions"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_requests_project_seq"`);
        await queryRunner.query(`DROP TABLE "project_requests"`);
    }

}
