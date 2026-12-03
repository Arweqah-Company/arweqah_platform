import { MigrationInterface, QueryRunner } from "typeorm";

/** Project management, phase 1 (FR-264): the table `projects`. */
export class Projects1797700000000 implements MigrationInterface {
    name = 'Projects1797700000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "projects" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "name" character varying(200) NOT NULL, "zoho_code" character varying(50), "manager_user_id" uuid, "portfolio_id" uuid, "client_id" uuid, "start_date" date, "end_date" date, "stage" smallint NOT NULL DEFAULT '0', CONSTRAINT "PK_projects" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_projects_zoho_code" ON "projects" ("zoho_code") WHERE deleted_at IS NULL AND zoho_code IS NOT NULL`);
        await queryRunner.query(`CREATE INDEX "IDX_projects_portfolio" ON "projects" ("portfolio_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_projects_client" ON "projects" ("client_id")`);
        await queryRunner.query(`ALTER TABLE "projects" ADD CONSTRAINT "FK_projects_manager" FOREIGN KEY ("manager_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "projects" ADD CONSTRAINT "FK_projects_portfolio" FOREIGN KEY ("portfolio_id") REFERENCES "portfolios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "projects" ADD CONSTRAINT "FK_projects_client" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "projects" DROP CONSTRAINT "FK_projects_client"`);
        await queryRunner.query(`ALTER TABLE "projects" DROP CONSTRAINT "FK_projects_portfolio"`);
        await queryRunner.query(`ALTER TABLE "projects" DROP CONSTRAINT "FK_projects_manager"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_projects_client"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_projects_portfolio"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_projects_zoho_code"`);
        await queryRunner.query(`DROP TABLE "projects"`);
    }

}
