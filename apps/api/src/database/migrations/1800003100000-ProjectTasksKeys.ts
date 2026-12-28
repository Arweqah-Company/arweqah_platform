import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Project tasks (FR-299): every team role that reads the overview reads the tasks; a role that edits the plan (the project manager's,
 * and whoever an administrator gave it to) may add them.
 */
export class ProjectTasksKeys1800003100000 implements MigrationInterface {
  name = 'ProjectTasksKeys1800003100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [from, to] of [['projects.overview.view', 'projects.tasks.view'], ['projects.plan.edit_plan', 'projects.tasks.create']]) {
      await queryRunner.query(
        `INSERT INTO project_role_keys (role_id, permission_key)
         SELECT k.role_id, $2 FROM project_role_keys k WHERE k.permission_key = $1
         ON CONFLICT DO NOTHING`,
        [from, to],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM project_role_keys WHERE permission_key IN ('projects.tasks.view', 'projects.tasks.create')`);
  }
}
