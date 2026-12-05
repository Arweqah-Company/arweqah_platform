import { MigrationInterface, QueryRunner } from "typeorm";

/** Project stakeholders (FR-265): people of the owner party and their access to the owner link. */
export class ProjectStakeholders1798100000000 implements MigrationInterface {
    name = 'ProjectStakeholders1798100000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_stakeholders" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "project_id" uuid NOT NULL, "name" character varying(150) NOT NULL, "email" character varying(200) NOT NULL, "phone" character varying(30), CONSTRAINT "PK_7d0a1e00368411e2e958e8cb24b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_stakeholders_project" ON "project_stakeholders"  ("project_id") `);
        await queryRunner.query(`CREATE TABLE "project_stakeholder_access" ("stakeholder_id" uuid NOT NULL, "status" character varying(8) NOT NULL, "password_hash" character varying(200), "granted_by" uuid, "granted_at" TIMESTAMP WITH TIME ZONE, "revoked_by" uuid, "revoked_at" TIMESTAMP WITH TIME ZONE, "last_login_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_1b6a5a4d28cf4edae1d4ab66d30" PRIMARY KEY ("stakeholder_id"))`);
        await queryRunner.query(`ALTER TABLE "project_stakeholders" ADD CONSTRAINT "FK_project_stakeholders_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_stakeholder_access" ADD CONSTRAINT "FK_project_stakeholder_access_stakeholder" FOREIGN KEY ("stakeholder_id") REFERENCES "project_stakeholders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_stakeholders_email" ON "project_stakeholders"  ("project_id", "email") WHERE deleted_at IS NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."UQ_project_stakeholders_email"`);
        await queryRunner.query(`ALTER TABLE "project_stakeholder_access" DROP CONSTRAINT "FK_project_stakeholder_access_stakeholder"`);
        await queryRunner.query(`ALTER TABLE "project_stakeholders" DROP CONSTRAINT "FK_project_stakeholders_project"`);
        await queryRunner.query(`DROP TABLE "project_stakeholder_access"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_stakeholders_project"`);
        await queryRunner.query(`DROP TABLE "project_stakeholders"`);
    }

}
