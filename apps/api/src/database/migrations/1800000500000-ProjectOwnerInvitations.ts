import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectOwnerInvitations1800000500000 implements MigrationInterface {
    name = 'ProjectOwnerInvitations1800000500000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_owner_invitations" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "project_id" uuid NOT NULL, "subject" character varying(200) NOT NULL, "body" text NOT NULL, "separate_password" boolean NOT NULL DEFAULT false, "recipients" jsonb NOT NULL DEFAULT '[]', "status" character varying(10) NOT NULL, "sent_by" uuid, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_00c049b7b2328c4dcc05cc6774d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_owner_invitations_project" ON "project_owner_invitations"  ("project_id", "created_at") `);
        await queryRunner.query(`ALTER TABLE "project_owner_invitations" ADD CONSTRAINT "FK_project_owner_invitations_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_owner_invitations" DROP CONSTRAINT "FK_project_owner_invitations_project"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_owner_invitations_project"`);
        await queryRunner.query(`DROP TABLE "project_owner_invitations"`);
    }

}
