import { describe, expect, it } from 'vitest';
import { portalWorld } from './helpers/portal-world';
import { due, UNKNOWN } from './helpers/project-request-fixtures';
import { useTestApp } from './setup/test-app';

const team = (over: Record<string, unknown> = {}) => ({ type: 'info', title: 'نحتاج معلومة', description: 'أرسلوا العنوان', dueAt: due(), ...over });

describe('The owner party portal: «new» marks and the preview as a person (FR-272)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await portalWorld(t, 'مشروع العلامات');
    const cookie = await world.signIn();
    const rows = async () => (await world.get('requests', cookie).expect(200)).body as { id: string; unread: boolean }[];
    const request = async (over: Record<string, unknown> = {}) => (await world.agent.post(`${world.base}/requests`).send(team(over)).expect(201)).body.id as string;
    return { ...world, cookie, rows, request };
  }

  it('FR-272: a request the team sent is new until the person opens it, and new again after the team answers; their own writing is never new', async () => {
    const { rows, request, get, cookie, agent, base, door, portal } = await setup();
    const id = await request();
    expect(await rows()).toEqual([expect.objectContaining({ id, unread: true })]);
    expect(((await get('summary', cookie).expect(200)).body as { waiting: { unread: boolean }[] }).waiting[0]?.unread).toBe(true);
    await get(`requests/${id}`, cookie).expect(200);
    expect((await rows())[0]!.unread).toBe(false);
    await door.post(`${portal}/requests/${id}/messages`).set('Cookie', cookie).send({ body: 'وصلنا' }).expect(201);
    expect((await rows())[0]!.unread).toBe(false);
    await new Promise((r) => setTimeout(r, 15));
    await agent.post(`${base}/requests/${id}/messages`).send({ body: 'رد الفريق' }).expect(201);
    expect((await rows())[0]!.unread).toBe(true);
    await get(`requests/${id}`, cookie).expect(200);
    expect((await rows())[0]!.unread).toBe(false);
  });

  it('FR-272: a request the owner party started is not new for them', async () => {
    const { door, portal, cookie, rows, agent, base } = await setup();
    await agent.put(`${base}/owner-link/settings`).send({ allowRequests: true, notifyEmail: false, expiresOn: new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10) }).expect(200);
    const made = (await door.post(`${portal}/requests`).set('Cookie', cookie).send({ type: 'info', title: 'طلب من العميل' }).expect(201)).body.id as string;
    expect(await rows()).toEqual([expect.objectContaining({ id: made, unread: false })]);
  });

  it('FR-272: the team looks as a chosen person: that person\'s name and marks, nothing is written, a person of another project is a 404, no key is a 403', async () => {
    const { agent, base, person, request, rows, maker } = await setup();
    const id = await request();
    const preview = (path: string, as?: string) => agent.get(`${base}/owner-preview/${path}${as ? `?as=${as}` : ''}`);
    expect(((await preview('requests').expect(200)).body as { unread: boolean }[])[0]!.unread).toBe(false);
    expect(((await preview('requests', person.id).expect(200)).body as { unread: boolean }[])[0]!.unread).toBe(true);
    expect(((await preview('requests', person.id).expect(200)).body as { unread: boolean }[])[0]!.unread).toBe(true);
    expect((await preview('me', person.id).expect(200)).body.person).toMatchObject({ name: 'مندوب العميل' });
    expect((await preview('people').expect(200)).body).toEqual([{ id: person.id, name: 'مندوب العميل' }]);
    await preview('requests', UNKNOWN).expect(404);
    await preview('requests', 'not-a-uuid').expect(400);
    await maker.get(`${base}/owner-preview/people`).expect(403);
    expect((await rows())[0]).toMatchObject({ id, unread: true });
  });
});
