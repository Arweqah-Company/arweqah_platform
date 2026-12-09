import { CorePermission, projectKeyOf, type ProjectAccessDto, type ProjectActivityDto, type ProjectDto, type ProjectTeamDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { ProjectRolesDefaultsService } from '../src/modules/project-roles/application/services/project-roles-defaults.service';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const PLATFORM = [CorePermission.ProjectsView, CorePermission.ProjectsCreate, CorePermission.ProjectsOverviewView, CorePermission.ProjectRolesView];
const grants = (keys: string[]) => keys.map((key) => ({ key, scope: ALL }));

describe('Project team and log inside a project (FR-265)', () => {
  const t = useTestApp();

  /** A project made by `maker` whose manager is `manager`: the manager joins the team with the first seeded role, which holds every key. */
  async function setup() {
    await t.app.get(ProjectRolesDefaultsService).ensure();
    const manager = await t.factories.user({ grants: grants(PLATFORM) });
    const maker = await t.factories.signIn(await t.factories.user({ grants: grants([...PLATFORM, CorePermission.ProjectsUpdate]) }));
    const project = (await maker.post('/api/projects').send({ name: 'مشروع الفريق', managerUserId: manager.id, startDate: '2026-11-24' }).expect(201)).body as ProjectDto;
    return { manager, maker, project, managerAgent: await t.factories.signIn(manager) };
  }

  it('FR-265: the manager is on the team from the start with the manager role, and the team lists the roles to choose from', async () => {
    const { project, managerAgent, manager } = await setup();
    const team = (await managerAgent.get(`/api/projects/${project.id}/members`).expect(200)).body as ProjectTeamDto;
    expect(team.members).toHaveLength(1);
    expect(team.members[0]).toMatchObject({ userId: manager.id, startsOn: '2026-11-24' });
    expect(team.roles.length).toBeGreaterThanOrEqual(8);
    const access = (await managerAgent.get(`/api/projects/${project.id}/access`).expect(200)).body as ProjectAccessDto;
    expect(access).toMatchObject({ member: true });
    expect(access.keys).toContain(projectKeyOf('psettings', 'team_add'));
  });

  it('FR-265: adds a member, changes their role and start day, removes them, and writes each step to the project log', async () => {
    const { project, managerAgent } = await setup();
    const person = await t.factories.user();
    const roles = ((await managerAgent.get(`/api/projects/${project.id}/members`)).body as ProjectTeamDto).roles;
    const added = (await managerAgent.post(`/api/projects/${project.id}/members`).send({ userId: person.id, roleId: roles[1]!.id, startsOn: '2026-12-01' }).expect(201)).body as ProjectTeamDto;
    const member = added.members.find((m) => m.userId === person.id)!;
    expect(member).toMatchObject({ roleId: roles[1]!.id, startsOn: '2026-12-01' });
    const edited = (await managerAgent.put(`/api/projects/${project.id}/members/${member.id}`).send({ roleId: roles[5]!.id, startsOn: '2026-12-15' }).expect(200)).body as ProjectTeamDto;
    expect(edited.members.find((m) => m.id === member.id)).toMatchObject({ roleId: roles[5]!.id, startsOn: '2026-12-15' });
    await managerAgent.delete(`/api/projects/${project.id}/members/${member.id}`).expect(204);
    const removed = (await managerAgent.get(`/api/projects/${project.id}/members`).expect(200)).body as ProjectTeamDto;
    expect(removed.members.find((m) => m.id === member.id)).toBeUndefined();
    const log = (await managerAgent.get(`/api/projects/${project.id}/activity`).expect(200)).body as ProjectActivityDto[];
    expect(log.map((l) => l.action)).toEqual(['member_removed', 'member_changed', 'member_added']);
  });

  it('FR-265: refuses a repeated person (409), an unknown person or role (422) and a bad body (400)', async () => {
    const { project, managerAgent, manager } = await setup();
    const roles = ((await managerAgent.get(`/api/projects/${project.id}/members`)).body as ProjectTeamDto).roles;
    const unknown = '00000000-0000-4000-8000-000000000999';
    expect((await managerAgent.post(`/api/projects/${project.id}/members`).send({ userId: manager.id, roleId: roles[0]!.id, startsOn: '2026-12-01' }).expect(409)).body.code).toBe('PROJECT_MEMBER_EXISTS');
    const person = await t.factories.user();
    expect((await managerAgent.post(`/api/projects/${project.id}/members`).send({ userId: unknown, roleId: roles[0]!.id, startsOn: '2026-12-01' }).expect(422)).body.code).toBe('PROJECT_MEMBER_PERSON_UNKNOWN');
    expect((await managerAgent.post(`/api/projects/${project.id}/members`).send({ userId: person.id, roleId: unknown, startsOn: '2026-12-01' }).expect(422)).body.code).toBe('PROJECT_MEMBER_ROLE_UNKNOWN');
    await managerAgent.post(`/api/projects/${project.id}/members`).send({ userId: person.id, roleId: roles[0]!.id }).expect(400);
    await managerAgent.post(`/api/projects/${project.id}/members`).send({ userId: person.id, roleId: roles[0]!.id, startsOn: 'غدًا' }).expect(400);
  });

  it('FR-265: a person who is not on the team (even with the platform keys) cannot read the team or the log or change it (403)', async () => {
    const { project, maker, managerAgent } = await setup();
    const roles = ((await managerAgent.get(`/api/projects/${project.id}/members`)).body as ProjectTeamDto).roles;
    expect((await maker.get(`/api/projects/${project.id}/members`).expect(403)).body.code).toBe('PROJECT_KEY_MISSING');
    await maker.get(`/api/projects/${project.id}/activity`).expect(403);
    await maker.post(`/api/projects/${project.id}/members`).send({ userId: (await t.factories.user()).id, roleId: roles[0]!.id, startsOn: '2026-12-01' }).expect(403);
    expect(((await maker.get(`/api/projects/${project.id}/access`).expect(200)).body as ProjectAccessDto).member).toBe(false);
  });

  it('FR-265: a member whose role lacks the add key can read the team but not add (403)', async () => {
    const { project, managerAgent } = await setup();
    const roles = ((await managerAgent.get(`/api/projects/${project.id}/members`)).body as ProjectTeamDto).roles;
    const viewer = await t.factories.user();
    const viewerRole = roles.find((r) => r.name === 'مشاهد') ?? roles[5]!;
    await managerAgent.post(`/api/projects/${project.id}/members`).send({ userId: viewer.id, roleId: viewerRole.id, startsOn: '2026-12-01' }).expect(201);
    const agent = await t.factories.signIn(viewer);
    const access = (await agent.get(`/api/projects/${project.id}/access`).expect(200)).body as ProjectAccessDto;
    expect(access.keys).not.toContain(projectKeyOf('psettings', 'team_add'));
    await agent.post(`/api/projects/${project.id}/members`).send({ userId: (await t.factories.user()).id, roleId: viewerRole.id, startsOn: '2026-12-01' }).expect(403);
  });

  it('FR-265: an unknown project is 404, and changing the manager of a project adds the new manager to the team', async () => {
    const { project, maker, managerAgent } = await setup();
    await managerAgent.get('/api/projects/00000000-0000-4000-8000-000000000999/members').expect(404);
    const next = await t.factories.user({ grants: grants(PLATFORM) });
    await maker.put(`/api/projects/${project.id}`).send({ name: 'مشروع الفريق', managerUserId: next.id }).expect(200);
    const team = (await managerAgent.get(`/api/projects/${project.id}/members`).expect(200)).body as ProjectTeamDto;
    expect(team.members.map((m) => m.userId)).toContain(next.id);
    expect(team.members).toHaveLength(2);
  });
});
