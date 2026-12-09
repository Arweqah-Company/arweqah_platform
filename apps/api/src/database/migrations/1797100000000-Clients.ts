import { MigrationInterface, QueryRunner } from "typeorm";

/** Project management, phase 1 (FR-258): the table `clients` (owner parties of projects). */
export class Clients1797100000000 implements MigrationInterface {
    name = 'Clients1797100000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "clients" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "name" character varying(200) NOT NULL, "email" character varying(200), "phone" character varying(30), CONSTRAINT "PK_clients" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_clients_name" ON "clients" ("name") WHERE deleted_at IS NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."UQ_clients_name"`);
        await queryRunner.query(`DROP TABLE "clients"`);
    }

}
