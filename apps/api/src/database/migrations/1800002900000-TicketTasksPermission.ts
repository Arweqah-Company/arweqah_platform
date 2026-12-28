import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Tasks from a ticket (FR-298): `tickets.create_task` for the assignee (the «everyone» role, `own`) and for the head of every unit (`subtree`),
 * only where the role lacks the key.
 */
export class TicketTasksPermission1800002900000 implements MigrationInterface {
  name = 'TicketTasksPermission1800002900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [rule, scope] of [['everyone', 'own'], ['node_head', 'subtree']]) {
      await queryRunner.query(
        `INSERT INTO role_permissions (role_id, permission_key, scope)
         SELECT r.id, 'tickets.create_task', $2 FROM roles r WHERE r.auto_rule = $1
         AND NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id = r.id AND p.permission_key = 'tickets.create_task')`,
        [rule, scope],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM role_permissions p USING roles r WHERE p.role_id = r.id AND r.auto_rule IN ('everyone', 'node_head') AND p.permission_key = 'tickets.create_task'`);
  }
}
