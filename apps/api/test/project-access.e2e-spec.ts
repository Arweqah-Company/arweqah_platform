import { CorePermission, type ProjectDto, type ProjectTeamDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

describe('Being on a project team opens the project pages for that project only (FR-267)', () => {
  const t = useTestApp();

  it('FR-267: a person with no platform keys who is put on a team sees the projects page with that project only, and loses it when removed', async () => {
    const { agent, base, project, maker } = await projectWorld(t, 'مشروعي', [CorePermission.ProjectsUpdate]);
    const other = (await maker.post('/api/projects').send({ name: 'مشروع غيري' }).expect(201)).body as ProjectDto;
    const person = await t.factories.user();
    const personAgent = await t.factories.signIn(person);
    await personAgent.get('/api/projects').expect(403);
    const roles = ((await agent.get(`${base}/members`).expect(200)).body as ProjectTeamDto).roles;
    await agent.post(`${base}/members`).send({ userId: person.id, roleId: roles[1]!.id, startsOn: '2026-12-01' }).expect(201);

    const keys = ((await personAgent.get('/api/me/access').expect(200)).body as { grants: { key: string }[] }).grants.map((g) => g.key);
    expect(keys).toEqual(expect.arrayContaining([CorePermission.ProjectsView, CorePermission.ProjectsOverviewView]));
    const list = (await personAgent.get('/api/projects').expect(200)).body as ProjectDto[];
    expect(list.map((p) => p.id)).toEqual([project.id]);
    await personAgent.get(`/api/projects/${project.id}`).expect(200);
    await personAgent.get(`/api/projects/${other.id}`).expect(404);
    const options = (await personAgent.get('/api/projects/options').expect(200)).body as { clients: unknown[] };
    expect(options.clients).toEqual([]);
    await personAgent.post('/api/projects').send({ name: 'ممنوع' }).expect(403);

    const member = ((await agent.get(`${base}/members`)).body as ProjectTeamDto).members.find((m) => m.userId === person.id)!;
    await agent.delete(`${base}/members/${member.id}`).expect(204);
    await personAgent.get('/api/projects').expect(403);
  });

  it('FR-267: changing the manager keeps the previous one on the team, or takes them off and puts the new one in when asked', async () => {
    const { agent, project, manager, maker } = await projectWorld(t, 'تغيير المدير', [CorePermission.ProjectsUpdate]);
    const next = await t.factories.user();
    const next2 = await t.factories.user();
    const team = async () => ((await agent.get(`/api/projects/${project.id}/members`)).body as ProjectTeamDto).members.map((m) => m.userId);
    await maker.put(`/api/projects/${project.id}`).send({ name: 'تغيير المدير', managerUserId: next.id }).expect(200);
    expect(await team()).toEqual(expect.arrayContaining([manager.id, next.id]));
    await maker.put(`/api/projects/${project.id}`).send({ name: 'تغيير المدير', managerUserId: next2.id, removePreviousManager: true }).expect(200);
    const after = await team();
    expect(after).toContain(manager.id);
    expect(after).toContain(next2.id);
    expect(after).not.toContain(next.id);
  });
});
