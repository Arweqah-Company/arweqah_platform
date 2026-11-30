import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Deleting audit entries for good (FR-246). The trigger that makes `audit_logs` append-only keeps refusing every UPDATE and every DELETE, except a DELETE
 * inside a transaction that has set `app.audit_purge` to `on` (only the purge service does, in the same transaction that records the deletion in the chain).
 */
export class AuditPurge1796600000000 implements MigrationInterface {
    name = 'AuditPurge1796600000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE OR REPLACE FUNCTION audit_logs_append_only() RETURNS trigger AS $$ BEGIN IF TG_OP = 'DELETE' AND current_setting('app.audit_purge', true) = 'on' THEN RETURN OLD; END IF; RAISE EXCEPTION 'audit_logs is append-only'; END; $$ LANGUAGE plpgsql`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE OR REPLACE FUNCTION audit_logs_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'audit_logs is append-only'; END; $$ LANGUAGE plpgsql`);
    }

}
