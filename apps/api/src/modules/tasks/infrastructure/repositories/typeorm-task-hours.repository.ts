import { Injectable } from '@nestjs/common';
import type { PermissionScope, TaskHoursOptionsDto, TaskLinkKind } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { likeContains } from '../../../../common/infrastructure/sql-like';
import { TaskHoursRepository, type TaskHoursFilters } from '../../domain/contracts/task-hours.repository';
import type { TaskRow, TaskViewer } from '../../domain/types/task.types';
import { reachSql, TASK_FROM, taskQuery } from './task-sql';

const LINKED: Record<TaskLinkKind, string> = { ticket: 't.ticket_id IS NOT NULL', project: 't.project_id IS NOT NULL', none: 't.ticket_id IS NULL AND t.project_id IS NULL' };

/** `$1` is the viewer. Their own tasks always; other people's inside the scope, never a personal one. */
const reached = (viewer: TaskViewer, scope: PermissionScope | null, values: unknown[]): string => `(t.assignee_user_id = $1 OR (NOT t.is_personal AND ${reachSql(scope, viewer, 'ae', values)}))`;

type Bind = (value: unknown) => string;

/** The filters on the task itself and on whose it is; an unset one is left out. */
function taskParts(f: TaskHoursFilters, bind: Bind): (string | false | undefined)[] {
  const search = f.search ? bind(likeContains(f.search)) : null;
  return [
    search !== null && `(t.title ILIKE ${search} OR ('TSK-' || lpad(t.number::text, 6, '0')) ILIKE ${search})`,
    f.status && `t.status = ${bind(f.status)}`,
    f.linkedTo && LINKED[f.linkedTo],
    f.assigneeId && `t.assignee_user_id = ${bind(f.assigneeId)}`,
    f.unitId && `ae.org_node_id IN (SELECT c.descendant_id FROM org_node_closure c WHERE c.ancestor_id = ${bind(f.unitId)})`,
    f.companyId && `ae.company_id = ${bind(f.companyId)}`,
  ];
}

/** The conditions of the filters, each value bound; `period` is the condition on a time entry `x`. */
function conditions(f: TaskHoursFilters, values: unknown[]): { where: string; period: string } {
  const bind: Bind = (value) => {
    values.push(value);
    return `$${values.length}`;
  };
  const days = [f.from && `x.worked_on >= ${bind(f.from)}`, f.to && `x.worked_on <= ${bind(f.to)}`].filter(Boolean);
  const period = days.length ? days.join(' AND ') : 'TRUE';
  const logged = f.logged && `EXISTS (SELECT 1 FROM task_time_entries x WHERE x.task_id = t.id AND ${period})`;
  const parts = [reached(f.viewer, f.scope, values), ...taskParts(f, bind), logged];
  return { where: parts.filter(Boolean).join(' AND '), period };
}

const periodSum = (period: string): string => `(SELECT COALESCE(SUM(x.minutes), 0)::int FROM task_time_entries x WHERE x.task_id = t.id AND ${period})`;

@Injectable()
export class TypeOrmTaskHoursRepository extends TaskHoursRepository {
  constructor(private readonly ds: DataSource) {
    super();
  }

  async page(f: TaskHoursFilters): Promise<{ rows: (TaskRow & { periodMinutes: number })[]; total: number; periodMinutes: number }> {
    const values: unknown[] = [f.viewer.userId];
    const { where, period } = conditions(f, values);
    const [totals]: { total: number; minutes: number }[] = await this.ds.query(
      `SELECT COUNT(*)::int AS total, COALESCE(SUM(${periodSum(period)}), 0)::int AS minutes ${TASK_FROM} WHERE t.deleted_at IS NULL AND ${where}`,
      values,
    );
    const offset = (f.page - 1) * f.pageSize;
    const sql = taskQuery(where, `ORDER BY ${periodSum(period)} DESC, t.number DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`)
      .replace(' FROM tasks t', `, ${periodSum(period)} AS "periodMinutes" FROM tasks t`);
    const rows = await this.ds.query(sql, [...values, f.pageSize, offset]);
    return { rows, total: totals?.total ?? 0, periodMinutes: totals?.minutes ?? 0 };
  }

  calendar(userId: string, { from, to }: { from: string; to: string }): Promise<(TaskRow & { days: Record<string, number> })[]> {
    const mine = 'x.task_id = t.id AND x.user_id = $1 AND x.worked_on BETWEEN $2 AND $3';
    const days = `COALESCE((SELECT json_object_agg(s.day, s.minutes) FROM (SELECT to_char(x.worked_on, 'YYYY-MM-DD') AS day, SUM(x.minutes)::int AS minutes FROM task_time_entries x WHERE ${mine} GROUP BY x.worked_on) s), '{}'::json)`;
    const open = "t.assignee_user_id = $1 AND t.archived_at IS NULL AND t.status NOT IN ('pending_approval', 'rejected', 'done')";
    const where = `((${open}) OR EXISTS (SELECT 1 FROM task_time_entries x WHERE ${mine}))`;
    return this.ds.query(taskQuery(where, 'ORDER BY t.number DESC LIMIT 200').replace(' FROM tasks t', `, ${days} AS days FROM tasks t`), [userId, from, to]);
  }

  async options(viewer: TaskViewer, scope: PermissionScope | null): Promise<TaskHoursOptionsDto> {
    const values: unknown[] = [viewer.userId];
    const seen = `FROM tasks t JOIN users au ON au.id = t.assignee_user_id
      LEFT JOIN employees ae ON ae.user_id = t.assignee_user_id AND ae.deleted_at IS NULL WHERE t.deleted_at IS NULL AND ${reached(viewer, scope, values)}`;
    const peopleSql = `SELECT DISTINCT t.assignee_user_id AS id, COALESCE(ae.full_name, au.name) AS name ${seen} ORDER BY name`;
    const [people, units, companies] = await Promise.all([
      this.ds.query(peopleSql, values),
      this.ds.query(
        `SELECT n.org_node_id AS id, MAX(n.name) FILTER (WHERE n.lang = 'ar') AS "nameAr", MAX(n.name) FILTER (WHERE n.lang = 'en') AS "nameEn"
         FROM org_node_translations n WHERE n.org_node_id IN (SELECT ae.org_node_id ${seen}) GROUP BY n.org_node_id ORDER BY 2`,
        values,
      ),
      this.ds.query(`SELECT n.company_id AS id, MAX(n.name) FILTER (WHERE n.lang = 'ar') AS "nameAr", MAX(n.name) FILTER (WHERE n.lang = 'en') AS "nameEn"
         FROM company_translations n WHERE n.company_id IN (SELECT ae.company_id ${seen}) GROUP BY n.company_id ORDER BY 2`, values),
    ]);
    return { people, units, companies };
  }
}
