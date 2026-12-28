import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The assignee of a ticket may hand it to a colleague of its unit (FR-294): `tickets.reassign` at scope `own` for the automatic «everyone» role, only where it lacks the key. */
export class TicketAssigneeReassign1800002700000 implements MigrationInterface {
  name = 'TicketAssigneeReassign1800002700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_key, scope)
      SELECT r.id, 'tickets.reassign', 'own' FROM roles r WHERE r.auto_rule = 'everyone'
      AND NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id = r.id AND p.permission_key = 'tickets.reassign')`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM role_permissions p USING roles r WHERE p.role_id = r.id AND r.auto_rule = 'everyone' AND p.permission_key = 'tickets.reassign' AND p.scope = 'own'`);
  }
}
