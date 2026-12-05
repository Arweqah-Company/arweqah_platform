import { CorePermission, type ProjectDto, type StakeholderDto, type StakeholderPasswordDto } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { checkPortalPassword } from '../src/modules/projects/application/services/stakeholder-password';
import { ProjectRolesDefaultsService } from '../src/modules/project-roles/application/services/project-roles-defaults.service';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const PLATFORM = [CorePermission.ProjectsView, CorePermission.ProjectsCreate, CorePermission.ProjectsOverviewView, CorePermission.ProjectsStakeholdersView];
const grants = (keys: string[]) => keys.map((key) => ({ key, scope: ALL }));
const UNKNOWN = '00000000-0000-4000-8000-000000000999';

describe('Project stakeholders and their access (FR-265)', () => {
  const t = useTestApp();

  async function setup() {
    await t.app.get(ProjectRolesDefaultsService).ensure();
    const manager = await t.factories.user({ grants: grants(PLATFORM) });
    const maker = await t.factories.signIn(await t.factories.user({ grants: grants(PLATFORM) }));
    const project = (await maker.post('/api/projects').send({ name: 'مشروع أصحاب المصلحة', managerUserId: manager.id }).expect(201)).body as ProjectDto;
    const agent = await t.factories.signIn(manager);
    const base = `/api/projects/${project.id}/stakeholders`;
    const add = async (name: string, email: string, phone?: string) => (await agent.post(base).send({ name, email, phone }).expect(201)).body as StakeholderDto;
    return { project, agent, maker, base, add };
  }

  it('FR-265: adds, edits and deletes a stakeholder; the e-mail is unique in the project ignoring case (409); a bad e-mail or name is 400', async () => {
    const { agent, base, add } = await setup();
    const one = await add('عبدالعزيز الراشد', 'a.alrashed@mot.example', '0551234567');
    expect(one).toMatchObject({ access: 'none', phone: '0551234567', lastLoginAt: null });
    expect((await agent.post(base).send({ name: 'مكرر', email: 'A.ALRASHED@mot.example' }).expect(409)).body.code).toBe('STAKEHOLDER_EMAIL_TAKEN');
    await agent.post(base).send({ name: 'ب', email: 'x@y.example' }).expect(400);
    await agent.post(base).send({ name: 'بريد سيئ', email: 'not-an-email' }).expect(400);
    await agent.post(base).send({ name: 'حقل زائد', email: 'z@y.example', extra: 1 }).expect(400);
    const edited = (await agent.put(`${base}/${one.id}`).send({ name: 'عبدالعزيز', email: 'a.alrashed@mot.example', phone: null }).expect(200)).body as StakeholderDto;
    expect(edited).toMatchObject({ name: 'عبدالعزيز', phone: null });
    await agent.delete(`${base}/${one.id}`).expect(204);
    await agent.put(`${base}/${one.id}`).send({ name: 'بعد الحذف', email: 'q@q.example' }).expect(404);
    await add('نفس الإيميل بعد الحذف', 'a.alrashed@mot.example');
  });

  it('FR-265: searches name, e-mail and phone and filters by access in the API', async () => {
    const { agent, base, add } = await setup();
    const a = await add('منى القحطاني', 'mona@mot.example', '0557654321');
    await add('سلطان الدوسري', 'sultan@mot.example', '0501112233');
    await agent.post(`${base}/${a.id}/access`).expect(201);
    const names = async (qs: string) => ((await agent.get(`${base}?${qs}`).expect(200)).body as StakeholderDto[]).map((s) => s.name);
    expect(await names(`q=${encodeURIComponent('منى')}`)).toEqual(['منى القحطاني']);
    expect(await names('q=sultan@')).toEqual(['سلطان الدوسري']);
    expect(await names('q=0557')).toEqual(['منى القحطاني']);
    expect(await names('access=on')).toEqual(['منى القحطاني']);
    expect(await names('access=none')).toEqual(['سلطان الدوسري']);
    await agent.get(`${base}?access=weird`).expect(400);
  });

  it('FR-265: grants access with a password shown once (only its hash is kept), regenerates it, withdraws it, and refuses the wrong state (422)', async () => {
    const { agent, base, add } = await setup();
    const one = await add('منى القحطاني', 'mona@mot.example');
    expect((await agent.delete(`${base}/${one.id}/access`).expect(422)).body.code).toBe('STAKEHOLDER_ACCESS_STATE');
    expect((await agent.post(`${base}/${one.id}/password`).expect(422)).body.code).toBe('STAKEHOLDER_ACCESS_STATE');
    const granted = (await agent.post(`${base}/${one.id}/access`).expect(201)).body as StakeholderPasswordDto;
    expect(granted.stakeholder.access).toBe('on');
    expect(granted.password).toMatch(/^[a-zA-Z2-9]{12}$/);
    expect((await agent.post(`${base}/${one.id}/access`).expect(422)).body.code).toBe('STAKEHOLDER_ACCESS_STATE');
    const rows = (await t.app.get(DataSource).query(`SELECT password_hash FROM project_stakeholder_access WHERE stakeholder_id = $1`, [one.id])) as { password_hash: string }[];
    expect(rows[0]!.password_hash).not.toContain(granted.password);
    expect(await checkPortalPassword(granted.password, rows[0]!.password_hash)).toBe(true);
    const again = (await agent.post(`${base}/${one.id}/password`).expect(201)).body as StakeholderPasswordDto;
    expect(again.password).not.toBe(granted.password);
    const [fresh] = (await t.app.get(DataSource).query(`SELECT password_hash FROM project_stakeholder_access WHERE stakeholder_id = $1`, [one.id])) as { password_hash: string }[];
    expect(await checkPortalPassword(granted.password, fresh!.password_hash)).toBe(false);
    expect(await checkPortalPassword(again.password, fresh!.password_hash)).toBe(true);
    const revoked = (await agent.delete(`${base}/${one.id}/access`).expect(200)).body as StakeholderDto;
    expect(revoked.access).toBe('off');
    const [cleared] = (await t.app.get(DataSource).query(`SELECT password_hash FROM project_stakeholder_access WHERE stakeholder_id = $1`, [one.id])) as { password_hash: string | null }[];
    expect(cleared!.password_hash).toBeNull();
    expect(((await agent.post(`${base}/${one.id}/access`).expect(201)).body as StakeholderPasswordDto).stakeholder.access).toBe('on');
  });

  it('FR-265: the password never appears in the project log or the audit trail, and each step is written to the log', async () => {
    const { project, agent, base, add } = await setup();
    const one = await add('منى القحطاني', 'mona@mot.example');
    const { password } = (await agent.post(`${base}/${one.id}/access`).expect(201)).body as StakeholderPasswordDto;
    const log = (await agent.get(`/api/projects/${project.id}/activity`).expect(200)).body as { action: string }[];
    expect(log.map((l) => l.action)).toEqual(['stakeholder_access_granted', 'stakeholder_added']);
    expect(JSON.stringify(log)).not.toContain(password);
  });

  it('FR-265: someone who is not on the team gets 403, an unknown project or stakeholder 404', async () => {
    const { project, maker, agent, base, add } = await setup();
    const one = await add('منى القحطاني', 'mona@mot.example');
    await maker.get(base).expect(403);
    await maker.post(base).send({ name: 'ممنوع', email: 'no@no.example' }).expect(403);
    await maker.post(`${base}/${one.id}/access`).expect(403);
    await agent.get(`/api/projects/${UNKNOWN}/stakeholders`).expect(404);
    await agent.post(`${base}/${UNKNOWN}/access`).expect(404);
    expect(project.id).toBeTruthy();
  });
});
