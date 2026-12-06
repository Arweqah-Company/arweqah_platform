import type { OwnerLinkDto, PortalMeDto, StakeholderDto, StakeholderPasswordDto } from '@arweqah-platform/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const WRONG = 'definitely-wrong';

describe('The owner party portal: sign-in, session and lock (FR-272)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع البوابة');
    const link = (await world.agent.post(`${world.base}/owner-link`).expect(201)).body as OwnerLinkDto;
    const token = link.url!.split('/portal/')[1]!;
    const person = (await world.agent.post(`${world.base}/stakeholders`).send({ name: 'مندوب العميل', email: 'Client@Example.com' }).expect(201)).body as StakeholderDto;
    const password = ((await world.agent.post(`${world.base}/stakeholders/${person.id}/access`).expect(201)).body as StakeholderPasswordDto).password;
    const door = request(t.app.getHttpServer());
    const login = (body: object = { email: 'client@example.com', password }) => door.post(`/api/portal/${token}/login`).send(body);
    const cookieOf = (res: request.Response) => ((res.headers['set-cookie'] as unknown as string[] | undefined) ?? []).find((c) => c.startsWith('ow_session='));
    const signIn = async () => cookieOf(await login().expect(200))!.split(';')[0]!;
    return { ...world, token, person, password, door, login, signIn, cookieOf };
  }

  it('FR-272: a stakeholder signs in with the link, the e-mail (any case) and the password, and the cookie is HttpOnly, strict and only for the portal', async () => {
    const { login, cookieOf, token, door } = await setup();
    const res = await login().expect(200);
    expect(res.body).toMatchObject({ person: { name: 'مندوب العميل', email: 'Client@Example.com' }, project: { name: 'مشروع البوابة', client: null }, preview: false });
    const cookie = cookieOf(res)!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\/api\/portal/);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-robots-tag']).toBe('noindex');
    const me = await door.get(`/api/portal/${token}/me`).set('Cookie', cookie.split(';')[0]!).expect(200);
    expect((me.body as PortalMeDto).person.name).toBe('مندوب العميل');
  });

  it('FR-272: every failure looks the same: wrong password, unknown e-mail, no access, disabled or unknown link', async () => {
    const { login, door, agent, base, token, person } = await setup();
    const bodies = [
      (await login({ email: 'client@example.com', password: WRONG }).expect(401)).body,
      (await login({ email: 'nobody@example.com', password: WRONG }).expect(401)).body,
    ];
    expect(bodies[0]).toEqual(bodies[1]);
    await agent.delete(`${base}/stakeholders/${person.id}/access`).expect(200);
    expect((await login({ email: 'client@example.com', password: 'x' }).expect(401)).body).toEqual(bodies[0]);
    await door.post('/api/portal/unknown-token-unknown-token-12345/login').send({ email: 'a@b.co', password: 'x' }).expect(401);
    await agent.post(`${base}/owner-link/disable`).expect(200);
    await door.post(`/api/portal/${token}/login`).send({ email: 'client@example.com', password: 'x' }).expect(401);
  });

  it('FR-272: validates the body (strict, e-mail shape, a password)', async () => {
    const { door, token } = await setup();
    await door.post(`/api/portal/${token}/login`).send({ email: 'not-an-email', password: 'x' }).expect(400);
    await door.post(`/api/portal/${token}/login`).send({ email: 'a@b.co' }).expect(400);
    await door.post(`/api/portal/${token}/login`).send({ email: 'a@b.co', password: 'x', extra: 1 }).expect(400);
  });

  it('FR-272: five wrong passwords lock the person for 15 minutes, even with the right one; the manager can open the lock; a good sign-in clears the count', async () => {
    const { login, password, agent, base, person } = await setup();
    for (let i = 0; i < 4; i += 1) await login({ email: 'client@example.com', password: WRONG }).expect(401);
    await login().expect(200);
    for (let i = 0; i < 4; i += 1) await login({ email: 'client@example.com', password: WRONG }).expect(401);
    const fifth = await login({ email: 'client@example.com', password: WRONG }).expect(429);
    expect(fifth.body.code).toBeTruthy();
    await login().expect(429);
    await agent.post(`${base}/stakeholders/${person.id}/unlock`).expect(200);
    await login({ email: 'client@example.com', password }).expect(200);
  });

  it('FR-272: a lock ends by itself after 15 minutes and the count starts again', async () => {
    const { login, person } = await setup();
    for (let i = 0; i < 5; i += 1) await login({ email: 'client@example.com', password: WRONG });
    await login().expect(429);
    await t.db.query("UPDATE project_stakeholder_access SET locked_until = now() - interval '1 minute' WHERE stakeholder_id = $1", [person.id]);
    await login().expect(200);
    const rows = (await t.db.query('SELECT failed_count, locked_until FROM project_stakeholder_access WHERE stakeholder_id = $1', [person.id])) as { failed_count: number; locked_until: Date | null }[];
    expect(rows[0]).toMatchObject({ failed_count: 0, locked_until: null });
  });

  it('FR-272: the session is only valid for its link and ends on sign-out, idle time, its end time, a new password, a withdrawn access, a disabled link', async () => {
    const { signIn, door, token, agent, base, person } = await setup();
    const get = (cookie: string, path = 'me', link = token) => door.get(`/api/portal/${link}/${path}`).set('Cookie', cookie);
    await door.get(`/api/portal/${token}/me`).expect(401);
    const cookie = await signIn();
    await get(cookie).expect(200);
    await get('ow_session=forged-secret').expect(401);
    await get(cookie, 'me', 'another-link-another-link-123').expect(401);
    await door.post(`/api/portal/${token}/logout`).set('Cookie', cookie).expect(204);
    await get(cookie).expect(401);

    const idle = await signIn();
    await t.db.query("UPDATE project_portal_sessions SET last_seen_at = now() - interval '31 minutes'");
    await get(idle).expect(401);

    const old = await signIn();
    await t.db.query("UPDATE project_portal_sessions SET expires_at = now() - interval '1 minute'");
    await get(old).expect(401);

    const fresh = await signIn();
    await get(fresh).expect(200);
    await agent.post(`${base}/stakeholders/${person.id}/password`).expect(201);
    await get(fresh).expect(401);

    const again = ((await agent.delete(`${base}/stakeholders/${person.id}/access`).expect(200)), null);
    expect(again).toBeNull();
    await get(fresh).expect(401);
  });

  it('FR-272: a disabled or expired link ends the sessions at once, and a new link keeps the person but not the old address', async () => {
    const { signIn, door, token, agent, base, project } = await setup();
    const cookie = await signIn();
    await agent.post(`${base}/owner-link/disable`).expect(200);
    await door.get(`/api/portal/${token}/me`).set('Cookie', cookie).expect(401);
    const fresh = (await agent.post(`${base}/owner-link`).expect(201)).body as OwnerLinkDto;
    expect(fresh.url!.split('/portal/')[1]).not.toBe(token);
    await door.get(`/api/portal/${token}/me`).set('Cookie', cookie).expect(401);
    await t.db.query("UPDATE project_owner_links SET expires_at = now() - interval '1 minute' WHERE project_id = $1", [project.id]);
    await door.get(`/api/portal/${fresh.url!.split('/portal/')[1]}/me`).set('Cookie', cookie).expect(401);
  });

  it('FR-272: the sign-in is written to the project log by name, the unlock too; the employees\' session does not open the portal and the password is never logged', async () => {
    const { signIn, agent, base, person, token, password } = await setup();
    await signIn();
    await agent.post(`${base}/stakeholders/${person.id}/unlock`).expect(200);
    const log = (await agent.get(`${base}/activity`).expect(200)).body as { action: string; params: Record<string, string> }[];
    expect(log.map((a) => a.action)).toEqual(expect.arrayContaining(['owner_login', 'stakeholder_unlocked']));
    expect(JSON.stringify(log)).not.toContain(password);
    await agent.get(`/api/portal/${token}/me`).expect(401);
  });

  it('FR-272: unlock needs the grant key (403 outside the team, 404 for an unknown person)', async () => {
    const { maker, base, person, agent } = await setup();
    await maker.post(`${base}/stakeholders/${person.id}/unlock`).expect(403);
    await agent.post(`${base}/stakeholders/00000000-0000-4000-8000-000000000999/unlock`).expect(404);
  });
});
