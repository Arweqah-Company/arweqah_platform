import { MigrationInterface, QueryRunner } from "typeorm";

/** Project management (FR-264): the contract of a project, written from the project form (one per project). */
export class ProjectContracts1797800000000 implements MigrationInterface {
    name = 'ProjectContracts1797800000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_contracts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "contract_no" character varying(100) NOT NULL, "signed_on" date, "value" numeric(14,2) NOT NULL, "vat_percent" numeric(5,2) NOT NULL DEFAULT '15', "party" character varying(200), "our_role" character varying(20) NOT NULL DEFAULT 'solo', CONSTRAINT "UQ_project_contracts_project" UNIQUE ("project_id"), CONSTRAINT "PK_project_contracts" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "project_contracts" ADD CONSTRAINT "FK_project_contracts_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_contracts" DROP CONSTRAINT "FK_project_contracts_project"`);
        await queryRunner.query(`DROP TABLE "project_contracts"`);
    }

}
