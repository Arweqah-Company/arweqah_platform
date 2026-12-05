import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectChangeRequests1799700000000 implements MigrationInterface {
    name = 'ProjectChangeRequests1799700000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_change_requests" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "project_id" uuid NOT NULL, "seq" integer NOT NULL, "title" character varying(200) NOT NULL, "category" character varying(14) NOT NULL DEFAULT 'commercial', "requested_on" date NOT NULL, "value_impact" numeric(14,2) NOT NULL DEFAULT '0', "duration_impact" integer NOT NULL DEFAULT '0', "assessment" text NOT NULL DEFAULT '', "description" text NOT NULL DEFAULT '', "status" character varying(10) NOT NULL DEFAULT 'draft', "created_by" uuid, "decided_by" uuid, "decided_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_9df827633d28ed6adcb97962aec" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_project_change_requests_project_seq" ON "project_change_requests"  ("project_id", "seq") `);
        await queryRunner.query(`CREATE TABLE "project_change_request_deliverables" ("change_request_id" uuid NOT NULL, "deliverable_id" uuid NOT NULL, CONSTRAINT "PK_d70f15a6c168eb3b1fbd29f6912" PRIMARY KEY ("change_request_id", "deliverable_id"))`);
        await queryRunner.query(`ALTER TABLE "project_change_requests" ADD CONSTRAINT "FK_project_change_requests_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_change_request_deliverables" ADD CONSTRAINT "FK_project_change_request_deliverables_request" FOREIGN KEY ("change_request_id") REFERENCES "project_change_requests"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_change_request_deliverables" ADD CONSTRAINT "FK_project_change_request_deliverables_item" FOREIGN KEY ("deliverable_id") REFERENCES "project_plan_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_change_request_deliverables" DROP CONSTRAINT "FK_project_change_request_deliverables_item"`);
        await queryRunner.query(`ALTER TABLE "project_change_request_deliverables" DROP CONSTRAINT "FK_project_change_request_deliverables_request"`);
        await queryRunner.query(`ALTER TABLE "project_change_requests" DROP CONSTRAINT "FK_project_change_requests_project"`);
        await queryRunner.query(`DROP TABLE "project_change_request_deliverables"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_project_change_requests_project_seq"`);
        await queryRunner.query(`DROP TABLE "project_change_requests"`);
    }

}
