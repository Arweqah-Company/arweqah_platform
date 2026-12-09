import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectPayments1799800000000 implements MigrationInterface {
    name = 'ProjectPayments1799800000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_payments" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "position" integer NOT NULL, "name" character varying(200) NOT NULL, "percent" numeric(5,2) NOT NULL, "due_on" date, CONSTRAINT "PK_c010268c49ac34052f10eeb37c1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "project_payment_deliverables" ("payment_id" uuid NOT NULL, "deliverable_id" uuid NOT NULL, CONSTRAINT "PK_e422b32290eb7acc0a70104bc9c" PRIMARY KEY ("payment_id", "deliverable_id"))`);
        await queryRunner.query(`ALTER TABLE "project_payments" ADD CONSTRAINT "FK_project_payments_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_payment_deliverables" ADD CONSTRAINT "FK_project_payment_deliverables_payment" FOREIGN KEY ("payment_id") REFERENCES "project_payments"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_payment_deliverables" ADD CONSTRAINT "FK_project_payment_deliverables_item" FOREIGN KEY ("deliverable_id") REFERENCES "project_plan_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_payment_deliverables" DROP CONSTRAINT "FK_project_payment_deliverables_item"`);
        await queryRunner.query(`ALTER TABLE "project_payment_deliverables" DROP CONSTRAINT "FK_project_payment_deliverables_payment"`);
        await queryRunner.query(`ALTER TABLE "project_payments" DROP CONSTRAINT "FK_project_payments_project"`);
        await queryRunner.query(`DROP TABLE "project_payment_deliverables"`);
        await queryRunner.query(`DROP TABLE "project_payments"`);
    }

}
