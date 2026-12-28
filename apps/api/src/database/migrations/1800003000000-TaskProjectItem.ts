import { MigrationInterface, QueryRunner } from "typeorm";

export class TaskProjectItem1800003000000 implements MigrationInterface {
    name = 'TaskProjectItem1800003000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tasks" ADD "project_item_kind" character varying(10)`);
        await queryRunner.query(`ALTER TABLE "tasks" ADD "project_item_id" uuid`);
        await queryRunner.query(`CREATE INDEX "IDX_tasks_project" ON "tasks"  ("project_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_tasks_ticket" ON "tasks"  ("ticket_id") `);
        await queryRunner.query(`ALTER TABLE "tasks" ADD CONSTRAINT "CHK_tasks_project_item" CHECK ((project_item_kind IS NULL) = (project_item_id IS NULL) AND (project_item_id IS NULL OR project_id IS NOT NULL))`);
        await queryRunner.query(`ALTER TABLE "tasks" ADD CONSTRAINT "CHK_tasks_one_source" CHECK (ticket_id IS NULL OR project_id IS NULL)`);
        await queryRunner.query(`ALTER TABLE "tasks" ADD CONSTRAINT "FK_tasks_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tasks" DROP CONSTRAINT "FK_tasks_project"`);
        await queryRunner.query(`ALTER TABLE "tasks" DROP CONSTRAINT "CHK_tasks_one_source"`);
        await queryRunner.query(`ALTER TABLE "tasks" DROP CONSTRAINT "CHK_tasks_project_item"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_tasks_ticket"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_tasks_project"`);
        await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "project_item_id"`);
        await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "project_item_kind"`);
    }

}
