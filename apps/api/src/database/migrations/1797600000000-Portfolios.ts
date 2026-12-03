import { MigrationInterface, QueryRunner } from "typeorm";

/** Project management, phase 1 (FR-263): the tables `portfolios` and `portfolio_extra_managers`. */
export class Portfolios1797600000000 implements MigrationInterface {
    name = 'Portfolios1797600000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "portfolios" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "org_node_id" uuid NOT NULL, CONSTRAINT "PK_portfolios" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_portfolios_org_node" ON "portfolios" ("org_node_id") WHERE deleted_at IS NULL`);
        await queryRunner.query(`CREATE TABLE "portfolio_extra_managers" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "portfolio_id" uuid NOT NULL, "user_id" uuid NOT NULL, "role" character varying(12) NOT NULL, CONSTRAINT "UQ_portfolio_extra_managers" UNIQUE ("portfolio_id", "user_id"), CONSTRAINT "PK_portfolio_extra_managers" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "portfolios" ADD CONSTRAINT "FK_portfolios_org_node" FOREIGN KEY ("org_node_id") REFERENCES "org_nodes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "portfolio_extra_managers" ADD CONSTRAINT "FK_portfolio_extra_managers_portfolio" FOREIGN KEY ("portfolio_id") REFERENCES "portfolios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "portfolio_extra_managers" ADD CONSTRAINT "FK_portfolio_extra_managers_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "portfolio_extra_managers" DROP CONSTRAINT "FK_portfolio_extra_managers_user"`);
        await queryRunner.query(`ALTER TABLE "portfolio_extra_managers" DROP CONSTRAINT "FK_portfolio_extra_managers_portfolio"`);
        await queryRunner.query(`ALTER TABLE "portfolios" DROP CONSTRAINT "FK_portfolios_org_node"`);
        await queryRunner.query(`DROP TABLE "portfolio_extra_managers"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_portfolios_org_node"`);
        await queryRunner.query(`DROP TABLE "portfolios"`);
    }

}
