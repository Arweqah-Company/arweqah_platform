import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectChangeEmails1800000100000 implements MigrationInterface {
    name = 'ProjectChangeEmails1800000100000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_change_emails" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "change_id" uuid NOT NULL, "to_emails" jsonb NOT NULL, "failed_emails" jsonb NOT NULL DEFAULT '[]', "subject" character varying(200) NOT NULL, "body" text NOT NULL, "attach_pdf" boolean NOT NULL, "status" character varying(10) NOT NULL, "error" text, "sent_by" uuid, CONSTRAINT "PK_c75b10ee1ea15a5c968f661232c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "project_change_emails" ADD CONSTRAINT "FK_project_change_emails_change" FOREIGN KEY ("change_id") REFERENCES "project_change_requests"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_change_emails" DROP CONSTRAINT "FK_project_change_emails_change"`);
        await queryRunner.query(`DROP TABLE "project_change_emails"`);
    }

}
