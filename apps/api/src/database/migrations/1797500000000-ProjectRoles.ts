import { MigrationInterface, QueryRunner } from "typeorm";

/** Project management, phase 1 (FR-262): the tables `project_roles` (the roles granted per project to team members) and `project_role_keys` (the team keys of a role; filled in phase 2). */
export class ProjectRoles1797500000000 implements MigrationInterface {
    name = 'ProjectRoles1797500000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_roles" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "name" character varying(100) NOT NULL, "is_system" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_project_roles" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_roles_name" ON "project_roles" (lower(btrim("name"))) WHERE deleted_at IS NULL`);
        await queryRunner.query(`CREATE TABLE "project_role_keys" ("role_id" uuid NOT NULL, "permission_key" character varying(120) NOT NULL, CONSTRAINT "PK_project_role_keys" PRIMARY KEY ("role_id", "permission_key"))`);
        await queryRunner.query(`ALTER TABLE "project_role_keys" ADD CONSTRAINT "FK_project_role_keys_role" FOREIGN KEY ("role_id") REFERENCES "project_roles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_role_keys" DROP CONSTRAINT "FK_project_role_keys_role"`);
        await queryRunner.query(`DROP TABLE "project_role_keys"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_roles_name"`);
        await queryRunner.query(`DROP TABLE "project_roles"`);
    }

}
