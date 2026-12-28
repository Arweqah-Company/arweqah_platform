import { CorePermission as P, projectKeyOf, riyadhToday, type LinkedTasksDto, type ProjectDto, type ProjectTeamDto, type TaskHoursPageDto, type TaskDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { ProjectRolesDefaultsService } from '../src/modules/project-roles/application/services/project-roles-defaults.service';
import type { TestAgent } from './factories/factories';
import { TASK_EMPLOYEE_GRANTS } from './factories/task-grants';
import { useTestApp } from './setup/test-app';

const own = [...TASK_EMPLOYEE_GRANTS, { key: P.TasksHoursView, scope: 'own' as const }];
const head = [...TASK_EMPLOYEE_GRANTS, { key: P.TasksHoursView, scope: 'subtree' as const }];
const all = (keys: string[]) => keys.map((key) => ({ key, scope: 'all' as const }));

describe('Working hours (FR-301) and the tasks of a project (FR-299)', () => {
  const t = useTestApp();

  async function world() {
    const org = await t.factories.org();
    const lead = await t.factories.user({ unit: org.unitA, grants: head });
    const report = await t.factories.user({ unit: org.unitA, grants: own });
    const peer = await t.factories.user({ unit: org.unitC, grants: own });
    await t.db.query('UPDATE employees SET manager_id = $1 WHERE id = $2', [lead.employeeId, report.employeeId]);
    await t.db.query('UPDATE org_nodes SET manager_id = $1 WHERE id = $2', [lead.employeeId, org.unitA.id]);
    return { org, lead, report, peer, agents: { lead: await t.factories.signIn(lead), report: await t.factories.signIn(report), peer: await t.factories.signIn(peer) } };
  }
  const hours = async (agent: TestAgent, query = ''): Promise<TaskHoursPageDto> => (await agent.get(`/api/tasks/hours${query}`).expect(200)).body;
  const make = async (agent: TestAgent, title: string): Promise<TaskDto> => (await agent.post('/api/tasks').send({ title, personal: true }).expect(201)).body;

  it('FR-301: each person reads their own hours, a head those of the unit too but never a personal task, and time logged shows on the task', async () => {
    const w = await world();
    const mine = await make(w.agents.report, 'تقرير المبيعات');
    await t.db.query('UPDATE tasks SET is_personal = FALSE, status = $2 WHERE id = $1', [mine.id, 'todo']);
    const secret = await make(w.agents.report, 'سر');
    await w.agents.report.post(`/api/tasks/${mine.id}/time`).send({ minutes: 90 }).expect(200);
    expect((await hours(w.agents.report)).items.map((x) => x.id).sort()).toEqual([mine.id, secret.id].sort());
    const seen = await hours(w.agents.lead);
    expect(seen.items.map((x) => x.id)).toEqual([mine.id]);
    expect(seen).toMatchObject({ periodMinutes: 90, items: [{ totalMinutes: 90, periodMinutes: 90, canLogTime: false }] });
    expect((await hours(w.agents.peer)).items).toEqual([]);
    expect((await w.agents.lead.get('/api/tasks/hours/options').expect(200)).body.people.map((p: { id: string }) => p.id)).toEqual([w.report.id]);
  });

  it('FR-301: searches by name, filters by what the task belongs to and the days, and validates', async () => {
    const w = await world();
    const task = await make(w.agents.report, 'تقرير المبيعات');
    await w.agents.report.post(`/api/tasks/${task.id}/time`).send({ minutes: 30 }).expect(200);
    expect((await hours(w.agents.report, `?search=${encodeURIComponent('المبيعات')}&linkedTo=none&logged=true`)).total).toBe(1);
    expect((await hours(w.agents.report, '?linkedTo=ticket')).total).toBe(0);
    expect((await hours(w.agents.report, '?from=2030-01-01')).items).toMatchObject([{ periodMinutes: 0, totalMinutes: 30 }]);
    expect((await hours(w.agents.report, `?unitId=${w.org.unitA.id}&companyId=00000000-0000-4000-8000-000000000000`)).total).toBe(0);
    await w.agents.report.get('/api/tasks/hours?from=yesterday').expect(400);
  });

  it('FR-301: is refused without the key', async () => {
    await world();
    const nobody = await t.factories.signIn(await t.factories.user({ without: [P.TasksHoursView] })); // every employee holds it: taken away here
    await nobody.get('/api/tasks/hours').expect(403);
    await nobody.get('/api/tasks/hours/options').expect(403);
  });

  it('FR-299: the manager adds a task to a member, links it to an item, and only the team reads it', async () => {
    await t.app.get(ProjectRolesDefaultsService).ensure();
    const platform = all([P.ProjectsView, P.ProjectsCreate, P.ProjectRolesView, ...TASK_EMPLOYEE_GRANTS.map((g) => g.key)]);
    const manager = await t.factories.user({ grants: platform });
    const member = await t.factories.user({ grants: own });
    const outsider = await t.factories.signIn(await t.factories.user({ grants: platform }));
    const boss = await t.factories.signIn(manager);
    const project = (await boss.post('/api/projects').send({ name: 'مشروع المهام', managerUserId: manager.id, startDate: '2026-11-24' }).expect(201)).body as ProjectDto;
    const base = `/api/projects/${project.id}`;
    const team = (await boss.get(`${base}/members`).expect(200)).body as ProjectTeamDto;
    await boss.post(`${base}/members`).send({ userId: member.id, roleId: team.roles[1]!.id, startsOn: '2026-12-01' }).expect(201);
    expect((await boss.get(`${base}/access`).expect(200)).body.keys).toContain(projectKeyOf('tasks', 'create'));
    const made = (await boss.post(`${base}/tasks`).send({ title: 'تجهيز الموقع', assigneeUserId: member.id }).expect(201)).body as LinkedTasksDto;
    expect(made).toMatchObject({ openCount: 1, items: [{ title: 'تجهيز الموقع', assignee: { id: member.id }, item: null }] });
    const items = (await boss.get(`${base}/tasks/items`).expect(200)).body as unknown[];
    expect(Array.isArray(items)).toBe(true);
    await boss.put(`${base}/tasks/${made.items[0]!.id}/item`).send({ item: { kind: 'plan', id: '00000000-0000-4000-8000-000000000999' } }).expect(404);
    await boss.post(`${base}/tasks`).send({ title: 'x', assigneeUserId: (await t.factories.user()).id }).expect(422);
    const agent = await t.factories.signIn(member);
    expect((await agent.get(`${base}/tasks`).expect(200)).body.items).toHaveLength(1);
    const mine = await agent.get(`/api/tasks/hours/calendar?from=${riyadhToday()}&to=${riyadhToday()}`).expect(200);
    expect(mine.body.tasks).toMatchObject([{ link: { kind: 'project', id: project.id } }]);
    await agent.post(`${base}/tasks`).send({ title: 'x', assigneeUserId: member.id }).expect(403);
    await outsider.get(`${base}/tasks`).expect(403);
    await outsider.get('/api/projects/00000000-0000-4000-8000-000000000999/tasks').expect(404);
  });

  it('FR-300: a person changes and deletes their own entries, never another’s', async () => {
    const w = await world();
    const task = await make(w.agents.report, 'مهمة');
    await w.agents.report.post(`/api/tasks/${task.id}/time`).send({ minutes: 30 }).expect(200);
    const [entry] = (await w.agents.report.get(`/api/tasks/${task.id}/time`).expect(200)).body as { id: string; editable: boolean }[];
    expect(entry!.editable).toBe(true);
    await w.agents.report.patch(`/api/tasks/${task.id}/time/${entry!.id}`).send({ minutes: 45 }).expect(200);
    expect((await hours(w.agents.report)).periodMinutes).toBe(45);
    await w.agents.report.patch(`/api/tasks/${task.id}/time/${entry!.id}`).send({ minutes: 45, workedOn: '2000-01-01' }).expect(422);
    await w.agents.peer.delete(`/api/tasks/${task.id}/time/${entry!.id}`).expect(404);
    await w.agents.report.delete(`/api/tasks/${task.id}/time/${entry!.id}`).expect(204);
    expect((await hours(w.agents.report)).periodMinutes).toBe(0);
  });

  it('FR-301: the week and the calendar give my own days, and typing a day replaces its time', async () => {
    const w = await world();
    const task = await make(w.agents.report, 'أسبوعي');
    const today = riyadhToday();
    const range = `/api/tasks/hours/calendar?from=${today}&to=${today}`;
    await w.agents.report.post(`/api/tasks/${task.id}/time`).send({ minutes: 30 }).expect(200);
    await w.agents.report.post(`/api/tasks/${task.id}/time`).send({ minutes: 15 }).expect(200);
    expect((await w.agents.report.get(range).expect(200)).body).toMatchObject({ today, tasks: [{ id: task.id, canLogTime: true, days: { [today]: 45 } }] });
    expect((await w.agents.lead.get(range).expect(200)).body.tasks).toEqual([]);
    await w.agents.report.put(`/api/tasks/${task.id}/time`).send({ workedOn: today, minutes: 120 }).expect(204);
    expect((await w.agents.report.get(`/api/tasks/${task.id}/time`).expect(200)).body).toMatchObject([{ minutes: 120, workedOn: today }]);
    await w.agents.report.put(`/api/tasks/${task.id}/time`).send({ workedOn: today, minutes: 0 }).expect(204);
    expect((await w.agents.report.get(range).expect(200)).body.tasks).toMatchObject([{ days: {} }]);
    await w.agents.report.put(`/api/tasks/${task.id}/time`).send({ workedOn: '2000-01-01', minutes: 10 }).expect(422);
    const yesterday = riyadhToday(new Date(Date.now() - 86_400_000));
    expect((await w.agents.report.put(`/api/tasks/${task.id}/time`).send({ workedOn: yesterday, minutes: 10 }).expect(422)).body.code).toBe('TASK_TIME_BEFORE_CREATED');
    expect((await w.agents.report.get(`/api/tasks/hours/calendar?from=${yesterday}&to=${yesterday}`).expect(200)).body.tasks).toEqual([]);
    await w.agents.report.put(`/api/tasks/${task.id}/time`).send({ workedOn: today, minutes: 1441 }).expect(400);
    await w.agents.peer.put(`/api/tasks/${task.id}/time`).send({ workedOn: today, minutes: 10 }).expect(404);
    await w.agents.report.get('/api/tasks/hours/calendar?from=2026-01-01&to=2026-12-31').expect(400);
    const nobody = await t.factories.signIn(await t.factories.user({ without: [P.TasksHoursView] }));
    await nobody.get(range).expect(403);
  });
});
