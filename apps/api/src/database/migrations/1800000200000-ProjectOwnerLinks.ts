import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectOwnerLinks1800000200000 implements MigrationInterface {
    name = 'ProjectOwnerLinks1800000200000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_owner_links" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "token_hash" character varying(64) NOT NULL, "token_cipher" text NOT NULL, "status" character varying(8) NOT NULL DEFAULT 'active', "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "issued_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "allow_requests" boolean NOT NULL DEFAULT false, "notify_email" boolean NOT NULL DEFAULT false, "created_by" uuid, "disabled_by" uuid, "disabled_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_f263db864c2a24f849eb01f3842" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_owner_links_token" ON "project_owner_links"  ("token_hash") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_owner_links_project" ON "project_owner_links"  ("project_id") `);
        await queryRunner.query(`CREATE TABLE "project_owner_shares" ("project_id" uuid NOT NULL, "section" character varying(20) NOT NULL, "shared_by" uuid, "shared_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_95f26b819eb4b0b3049a7aee35f" PRIMARY KEY ("project_id", "section"))`);
        await queryRunner.query(`ALTER TABLE "project_owner_links" ADD CONSTRAINT "FK_project_owner_links_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_owner_shares" ADD CONSTRAINT "FK_project_owner_shares_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_owner_shares" DROP CONSTRAINT "FK_project_owner_shares_project"`);
        await queryRunner.query(`ALTER TABLE "project_owner_links" DROP CONSTRAINT "FK_project_owner_links_project"`);
        await queryRunner.query(`DROP TABLE "project_owner_shares"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_owner_links_project"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_owner_links_token"`);
        await queryRunner.query(`DROP TABLE "project_owner_links"`);
    }

}
