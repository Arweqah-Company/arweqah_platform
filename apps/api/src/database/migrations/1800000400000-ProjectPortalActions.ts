import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectPortalActions1800000400000 implements MigrationInterface {
    name = 'ProjectPortalActions1800000400000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_portal_actions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "project_id" uuid NOT NULL, "stakeholder_id" uuid NOT NULL, "name" character varying(200) NOT NULL, "email" character varying(254) NOT NULL, "action" character varying(40) NOT NULL, "target_kind" character varying(20) NOT NULL, "target_id" uuid, "payload" jsonb NOT NULL DEFAULT '{}', "ip" character varying(64), "user_agent" character varying(300), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_9739a4e471ebd4810d50b0be45d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_portal_actions_project" ON "project_portal_actions"  ("project_id", "created_at") `);
        await queryRunner.query(`ALTER TABLE "project_portal_actions" ADD CONSTRAINT "FK_project_portal_actions_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_portal_actions" ADD CONSTRAINT "FK_project_portal_actions_stakeholder" FOREIGN KEY ("stakeholder_id") REFERENCES "project_stakeholders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_portal_actions" DROP CONSTRAINT "FK_project_portal_actions_stakeholder"`);
        await queryRunner.query(`ALTER TABLE "project_portal_actions" DROP CONSTRAINT "FK_project_portal_actions_project"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_portal_actions_project"`);
        await queryRunner.query(`DROP TABLE "project_portal_actions"`);
    }

}
