import { MigrationInterface, QueryRunner } from "typeorm";

/** Project team (FR-265): the people on a project with their role, and the project log. */
export class ProjectTeam1797900000000 implements MigrationInterface {
    name = 'ProjectTeam1797900000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_activity" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "project_id" uuid NOT NULL, "actor_user_id" uuid, "action" character varying(60) NOT NULL, "params" jsonb NOT NULL DEFAULT '{}', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d1d722fe8898deff9b95ba377a7" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_activity_project_at" ON "project_activity"  ("project_id", "created_at") `);
        await queryRunner.query(`CREATE TABLE "project_members" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "user_id" uuid NOT NULL, "role_id" uuid NOT NULL, "starts_on" date NOT NULL, CONSTRAINT "UQ_project_members_person" UNIQUE ("project_id", "user_id"), CONSTRAINT "PK_0b2f46f804be4aea9234c78bcc9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "project_activity" ADD CONSTRAINT "FK_project_activity_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_activity" ADD CONSTRAINT "FK_project_activity_actor" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_members" ADD CONSTRAINT "FK_project_members_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_members" ADD CONSTRAINT "FK_project_members_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_members" ADD CONSTRAINT "FK_project_members_role" FOREIGN KEY ("role_id") REFERENCES "project_roles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        // Every existing project's manager joins its team with the manager role (the first seeded role), so the team tab is not empty.
        await queryRunner.query(`INSERT INTO "project_members" ("project_id", "user_id", "role_id", "starts_on") SELECT p."id", p."manager_user_id", (SELECT r."id" FROM "project_roles" r WHERE r."is_system" AND r."deleted_at" IS NULL ORDER BY r."created_at" ASC LIMIT 1), COALESCE(p."start_date", CURRENT_DATE) FROM "projects" p WHERE p."manager_user_id" IS NOT NULL AND p."deleted_at" IS NULL AND EXISTS (SELECT 1 FROM "project_roles" r WHERE r."is_system" AND r."deleted_at" IS NULL) ON CONFLICT DO NOTHING`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_members" DROP CONSTRAINT "FK_project_members_role"`);
        await queryRunner.query(`ALTER TABLE "project_members" DROP CONSTRAINT "FK_project_members_user"`);
        await queryRunner.query(`ALTER TABLE "project_members" DROP CONSTRAINT "FK_project_members_project"`);
        await queryRunner.query(`ALTER TABLE "project_activity" DROP CONSTRAINT "FK_project_activity_actor"`);
        await queryRunner.query(`ALTER TABLE "project_activity" DROP CONSTRAINT "FK_project_activity_project"`);
        await queryRunner.query(`DROP TABLE "project_members"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_activity_project_at"`);
        await queryRunner.query(`DROP TABLE "project_activity"`);
    }

}
