import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectPortalSessions1800000300000 implements MigrationInterface {
    name = 'ProjectPortalSessions1800000300000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_portal_sessions" ("id" character varying(64) NOT NULL, "project_id" uuid NOT NULL, "stakeholder_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "last_seen_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "ip" character varying(64), "user_agent" character varying(300), CONSTRAINT "PK_c94cb5ec8c8b1faac8db8d79745" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_portal_sessions_stakeholder" ON "project_portal_sessions"  ("stakeholder_id") `);
        await queryRunner.query(`ALTER TABLE "project_stakeholder_access" ADD "failed_count" integer NOT NULL DEFAULT '0'`);
        await queryRunner.query(`ALTER TABLE "project_stakeholder_access" ADD "locked_until" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "project_portal_sessions" ADD CONSTRAINT "FK_project_portal_sessions_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_portal_sessions" ADD CONSTRAINT "FK_project_portal_sessions_stakeholder" FOREIGN KEY ("stakeholder_id") REFERENCES "project_stakeholders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_portal_sessions" DROP CONSTRAINT "FK_project_portal_sessions_stakeholder"`);
        await queryRunner.query(`ALTER TABLE "project_portal_sessions" DROP CONSTRAINT "FK_project_portal_sessions_project"`);
        await queryRunner.query(`ALTER TABLE "project_stakeholder_access" DROP COLUMN "locked_until"`);
        await queryRunner.query(`ALTER TABLE "project_stakeholder_access" DROP COLUMN "failed_count"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_portal_sessions_stakeholder"`);
        await queryRunner.query(`DROP TABLE "project_portal_sessions"`);
    }

}
