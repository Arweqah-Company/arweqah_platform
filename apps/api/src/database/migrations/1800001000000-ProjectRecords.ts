import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectRecords1800001000000 implements MigrationInterface {
    name = 'ProjectRecords1800001000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_records" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "type" character varying(10) NOT NULL, "title" character varying(300) NOT NULL, "owner_user_id" uuid, "recorded_on" date NOT NULL, "status" character varying(12), "severity" integer, "shared_with_owner" boolean NOT NULL DEFAULT false, "data" jsonb NOT NULL DEFAULT '{}', "created_by" uuid, CONSTRAINT "PK_929fd5fa0e5c3704c1a0ab81d6c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_records_project" ON "project_records"  ("project_id", "recorded_on") `);
        await queryRunner.query(`ALTER TABLE "project_records" ADD CONSTRAINT "FK_project_records_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_records" ADD CONSTRAINT "FK_project_records_owner" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);

        // The records page keeps one key set per kind: drop the keys of the old sketch, copy each new key from the role that holds its nearest old one.
        await queryRunner.query(`DELETE FROM "project_role_keys" WHERE "permission_key" ~ '^projects\\.records\\.(deliv_|templates_|new_from_template$|import$|bulk_add$)'`);
        await queryRunner.query(`INSERT INTO "project_role_keys" ("role_id", "permission_key")
            SELECT k."role_id", m."new_key" FROM "project_role_keys" k
            JOIN (VALUES
            ('projects.records.lesson_view', 'projects.records.corr_view'),
            ('projects.records.meet_view', 'projects.records.corr_view'),
            ('projects.records.stake_view', 'projects.records.corr_view'),
            ('projects.records.lesson_create', 'projects.records.corr_create'),
            ('projects.records.meet_create', 'projects.records.corr_create'),
            ('projects.records.stake_create', 'projects.records.corr_create'),
            ('projects.records.lesson_edit', 'projects.records.corr_edit'),
            ('projects.records.meet_edit', 'projects.records.corr_edit'),
            ('projects.records.stake_edit', 'projects.records.corr_edit'),
            ('projects.records.lesson_delete', 'projects.records.corr_delete'),
            ('projects.records.meet_delete', 'projects.records.corr_delete'),
            ('projects.records.stake_delete', 'projects.records.corr_delete'),
            ('projects.records.chg_view', 'projects.records.corr_view'),
            ('projects.records.share', 'projects.records.risk_edit'),
            ('projects.records.columns', 'projects.records.risk_view'),
            ('projects.records.export', 'projects.records.risk_view')
            ) AS m("new_key", "old_key") ON k."permission_key" = m."old_key"
            ON CONFLICT DO NOTHING`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "project_role_keys" WHERE "permission_key" ~ '^projects\\.records\\.(lesson_|meet_|stake_|chg_view$|share$|columns$)'`);

        await queryRunner.query(`ALTER TABLE "project_records" DROP CONSTRAINT "FK_project_records_owner"`);
        await queryRunner.query(`ALTER TABLE "project_records" DROP CONSTRAINT "FK_project_records_project"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_records_project"`);
        await queryRunner.query(`DROP TABLE "project_records"`);
    }

}
