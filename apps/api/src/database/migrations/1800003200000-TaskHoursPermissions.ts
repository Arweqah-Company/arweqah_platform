import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The working hours page (FR-301): everyone reads their own hours (`own`), the head of a unit those of the unit and below (`subtree`),
 * and both may export what they see. Added only where a role lacks the key.
 */
export class TaskHoursPermissions1800003200000 implements MigrationInterface {
  name = 'TaskHoursPermissions1800003200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const grants = [['everyone', 'tasks.hours_view', 'own'], ['everyone', 'tasks.hours_export', 'all'], ['node_head', 'tasks.hours_view', 'subtree'], ['node_head', 'tasks.hours_export', 'all']];
    for (const [rule, key, scope] of grants) {
      await queryRunner.query(
        `INSERT INTO role_permissions (role_id, permission_key, scope)
         SELECT r.id, $2::varchar, $3 FROM roles r WHERE r.auto_rule = $1
         AND NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id = r.id AND p.permission_key = $2::varchar)`,
        [rule, key, scope],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM role_permissions WHERE permission_key IN ('tasks.hours_view', 'tasks.hours_export')`);
  }
}
