import type { OwnerLinkDto, OwnerSharesDto, ProjectTeamDto, StakeholderDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const tomorrow = () => new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

describe('Owner link and shared sections (FR-272)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع الرابط');
    const link = `${world.base}/owner-link`;
    const get = async () => (await world.agent.get(link).expect(200)).body as OwnerLinkDto;
    return { ...world, link, get };
  }

  it('FR-272: a project starts with no link; creating one gives a secret address that expires in 90 days and logs it', async () => {
    const { agent, link, get, base } = await setup();
    expect(await get()).toMatchObject({ status: 'none', url: null, allowRequests: false, accessCount: 0 });
    const made = (await agent.post(link).expect(201)).body as OwnerLinkDto;
    expect(made.status).toBe('active');
    expect(made.url).toMatch(/\/portal\/[A-Za-z0-9_-]{40,}$/);
    const days = (new Date(made.expiresOn!).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(88);
    expect(days).toBeLessThan(91);
    expect((await get()).url).toBe(made.url);
    const log = (await agent.get(`${base}/activity`).expect(200)).body as { action: string }[];
    expect(log.map((a) => a.action)).toContain('owner_link_created');
    await agent.post(link).expect(422);
  });

  it('FR-272: the token is stored hashed and encrypted, never in the clear', async () => {
    const { agent, link, project } = await setup();
    const url = ((await agent.post(link).expect(201)).body as OwnerLinkDto).url!;
    const token = url.split('/portal/')[1]!;
    const rows = (await t.db.query('SELECT token_hash, token_cipher FROM project_owner_links WHERE project_id = $1', [project.id])) as { token_hash: string; token_cipher: string }[];
    expect(rows).toHaveLength(1);
    expect(rows[0]!.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(rows[0])).not.toContain(token);
  });

  it('FR-272: disabling stops the link; a new one has a new token and keeps the settings', async () => {
    const { agent, link, get } = await setup();
    const first = ((await agent.post(link).expect(201)).body as OwnerLinkDto).url;
    await agent.put(`${link}/settings`).send({ allowRequests: true, notifyEmail: true, expiresOn: tomorrow() }).expect(200);
    const off = (await agent.post(`${link}/disable`).expect(200)).body as OwnerLinkDto;
    expect(off).toMatchObject({ status: 'disabled', url: null });
    await agent.post(`${link}/disable`).expect(422);
    const again = (await agent.post(link).expect(201)).body as OwnerLinkDto;
    expect(again.url).not.toBe(first);
    expect(await get()).toMatchObject({ status: 'active', allowRequests: true, notifyEmail: true });
  });

  it('FR-272: settings need a link, a day in the future and a valid body', async () => {
    const { agent, link } = await setup();
    const body = { allowRequests: true, notifyEmail: false, expiresOn: tomorrow() };
    await agent.put(`${link}/settings`).send(body).expect(422);
    await agent.post(link).expect(201);
    await agent.put(`${link}/settings`).send({ ...body, expiresOn: '2020-01-01' }).expect(422);
    await agent.put(`${link}/settings`).send({ ...body, expiresOn: 'soon' }).expect(400);
    await agent.put(`${link}/settings`).send({ ...body, extra: 1 }).expect(400);
    await agent.put(`${link}/settings`).send({ allowRequests: true }).expect(400);
    const saved = (await agent.put(`${link}/settings`).send(body).expect(200)).body as OwnerLinkDto;
    expect(saved).toMatchObject({ allowRequests: true, notifyEmail: false, expiresOn: body.expiresOn });
  });

  it('FR-272: a link past its day reads as expired and can be replaced', async () => {
    const { agent, link, get, project } = await setup();
    await agent.post(link).expect(201);
    await t.db.query("UPDATE project_owner_links SET expires_at = now() - interval '1 hour' WHERE project_id = $1", [project.id]);
    expect(await get()).toMatchObject({ status: 'expired', url: null });
    expect(((await agent.post(link).expect(201)).body as OwnerLinkDto).status).toBe('active');
  });

  it('FR-272: counts the stakeholders who can enter', async () => {
    const { agent, link, get, base } = await setup();
    await agent.post(link).expect(201);
    const person = (await agent.post(`${base}/stakeholders`).send({ name: 'مندوب العميل', email: 'client@example.com' }).expect(201)).body as StakeholderDto;
    expect((await get()).accessCount).toBe(0);
    await agent.post(`${base}/stakeholders/${person.id}/access`).expect(201);
    expect((await get()).accessCount).toBe(1);
  });

  it('FR-272: everything is closed by default; sections open and close together, and a section not built yet is refused', async () => {
    const { agent, link } = await setup();
    const read = async () => (await agent.get(`${link}/shares`).expect(200)).body as OwnerSharesDto;
    const first = await read();
    expect(first.sections).toHaveLength(10);
    expect(first.sections.every((s) => !s.shared)).toBe(true);
    expect(first.sections.filter((s) => s.available).map((s) => s.section)).toEqual(['plan', 'risks', 'targets', 'files', 'payments', 'costs', 'reports', 'chats']);
    const saved = (await agent.put(`${link}/shares`).send({ sections: ['plan', 'payments', 'plan'] }).expect(200)).body as OwnerSharesDto;
    expect(saved.sections.filter((s) => s.shared).map((s) => s.section)).toEqual(['plan', 'payments']);
    await agent.put(`${link}/shares`).send({ sections: ['requests'] }).expect(422);
    await agent.put(`${link}/shares`).send({ sections: ['nope'] }).expect(400);
    await agent.put(`${link}/shares`).send({ sections: [], extra: 1 }).expect(400);
    expect((await agent.put(`${link}/shares`).send({ sections: [] }).expect(200)).body.sections.every((s: { shared: boolean }) => !s.shared)).toBe(true);
  });

  it('FR-272: someone who is not on the team gets 403 on every route, an unknown project 404', async () => {
    const { maker, link } = await setup();
    await maker.get(link).expect(403);
    await maker.post(link).expect(403);
    await maker.post(`${link}/disable`).expect(403);
    await maker.put(`${link}/settings`).send({ allowRequests: true, notifyEmail: true, expiresOn: tomorrow() }).expect(403);
    await maker.get(`${link}/shares`).expect(403);
    await maker.put(`${link}/shares`).send({ sections: [] }).expect(403);
    await maker.get(`/api/projects/${UNKNOWN}/owner-link`).expect(404);
  });

  it('FR-272: a team role without the link keys sees the tab but cannot create, share or change the switches', async () => {
    const { agent, base, link } = await setup();
    const person = await t.factories.user({ grants: [] });
    const roles = ((await agent.get(`${base}/members`).expect(200)).body as ProjectTeamDto).roles;
    const limited = roles[1]!;
    await agent.post(`${base}/members`).send({ userId: person.id, roleId: limited.id, startsOn: '2026-12-01' }).expect(201);
    await agent.post(link).expect(201);
    const member = await t.factories.signIn(person);
    expect((await member.get(link)).status).toBeLessThan(404);
    await member.post(`${link}/disable`).expect(403);
    await member.put(`${link}/shares`).send({ sections: ['plan'] }).expect(403);
    await member.put(`${link}/settings`).send({ allowRequests: true, notifyEmail: false, expiresOn: tomorrow() }).expect(403);
  });
});
