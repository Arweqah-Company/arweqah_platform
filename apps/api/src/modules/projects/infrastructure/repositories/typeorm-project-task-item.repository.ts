import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { projectKeyOf } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { ProjectTaskItemRepository, type ProjectTaskItem } from '../../domain/contracts/project-task-item.repository';

type Row = Omit<ProjectTaskItem, 'viewKey'> & { section: string; action: string };

@Injectable()
export class TypeOrmProjectTaskItemRepository extends ProjectTaskItemRepository {
  constructor(@InjectDataSource() private readonly db: DataSource) {
    super();
  }

  async list(projectId: string): Promise<ProjectTaskItem[]> {
    const rows: Row[] = await this.db.query(
      `SELECT 'plan' AS kind, id, name AS title, 'plan' AS section, 'view' AS action FROM project_plan_items WHERE project_id = $1
       UNION ALL SELECT 'target', id, name, 'targets', 'view' FROM project_targets WHERE project_id = $1
       UNION ALL SELECT 'record', id, title, 'records', type || '_view' FROM project_records WHERE project_id = $1
       UNION ALL SELECT 'request', id, title, 'requests', 'view' FROM project_requests WHERE project_id = $1 AND deleted_at IS NULL
       ORDER BY kind, title`,
      [projectId],
    );
    return rows.map(({ section, action, ...item }) => ({ ...item, viewKey: projectKeyOf(section, action) }));
  }
}
