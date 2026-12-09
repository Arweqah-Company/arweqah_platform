import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectValueChanges1800001200000 implements MigrationInterface {
    name = 'ProjectValueChanges1800001200000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_change_items" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "change_id" uuid NOT NULL, "position" integer NOT NULL DEFAULT '0', "title" character varying(200) NOT NULL, "values" jsonb NOT NULL DEFAULT '[]', CONSTRAINT "PK_9eaaee2061e2d13a604259249d6" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_change_items_change" ON "project_change_items"  ("change_id") `);
        await queryRunner.query(`CREATE TABLE "project_value_changes" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "kind" character varying(20) NOT NULL, "record_id" uuid, "record_name" character varying(300), "before" character varying(40) NOT NULL, "after" character varying(40) NOT NULL, "reason" character varying(20) NOT NULL, "item_id" uuid, "note" text, "file_id" uuid, "changed_by" uuid, CONSTRAINT "PK_0ab1f6f4cac5c456d3a72a475ea" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_project_value_changes_project" ON "project_value_changes"  ("project_id", "created_at") `);
        await queryRunner.query(`ALTER TABLE "project_change_requests" ADD "addendum_file_id" uuid`);
        await queryRunner.query(`ALTER TABLE "project_change_items" ADD CONSTRAINT "FK_project_change_items_change" FOREIGN KEY ("change_id") REFERENCES "project_change_requests"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_value_changes" ADD CONSTRAINT "FK_project_value_changes_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);

        // New keys of the change request (cancel, signed addendum): every team role that may reject a change request gets them.
        await queryRunner.query(`INSERT INTO "project_role_keys" ("role_id", "permission_key")
            SELECT "role_id", k.new_key FROM "project_role_keys"
            CROSS JOIN (VALUES ('projects.payments.chg_cancel'), ('projects.payments.chg_addendum')) AS k(new_key)
            WHERE "permission_key" = 'projects.payments.chg_reject' ON CONFLICT DO NOTHING`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "project_role_keys" WHERE "permission_key" IN ('projects.payments.chg_cancel', 'projects.payments.chg_addendum')`);
        await queryRunner.query(`ALTER TABLE "project_value_changes" DROP CONSTRAINT "FK_project_value_changes_project"`);
        await queryRunner.query(`ALTER TABLE "project_change_items" DROP CONSTRAINT "FK_project_change_items_change"`);
        await queryRunner.query(`ALTER TABLE "project_change_requests" DROP COLUMN "addendum_file_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_value_changes_project"`);
        await queryRunner.query(`DROP TABLE "project_value_changes"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_project_change_items_change"`);
        await queryRunner.query(`DROP TABLE "project_change_items"`);
    }

}
