import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Downloading the figures report (FR-302) has its own key: every role that already views the figures gets it with the same scope,
 * and the head roles that lack both get it at `subtree`.
 */
export class TicketFiguresExport1800003300000 implements MigrationInterface {
  name = 'TicketFiguresExport1800003300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `INSERT INTO role_permissions (role_id, permission_key, scope)
       SELECT p.role_id, 'tickets.figures_export', p.scope FROM role_permissions p WHERE p.permission_key = 'tickets.figures_view'
       AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = p.role_id AND x.permission_key = 'tickets.figures_export')`,
    );
    await queryRunner.query(
      `INSERT INTO role_permissions (role_id, permission_key, scope)
       SELECT r.id, 'tickets.figures_export', 'subtree' FROM roles r WHERE r.auto_rule = 'node_head'
       AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = r.id AND x.permission_key = 'tickets.figures_export')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM role_permissions WHERE permission_key = 'tickets.figures_export'`);
  }
}
