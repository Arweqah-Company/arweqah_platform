import { describe, expect, it } from 'vitest';
import { ProjectPortalRepository } from '../src/modules/projects/domain/contracts/project-portal.repository';
import { portalWorld } from './helpers/portal-world';
import { due, UNKNOWN } from './helpers/project-request-fixtures';
import { useTestApp } from './setup/test-app';

const team = (over: Record<string, unknown> = {}) => ({ type: 'info', title: 'نحتاج معلومة', description: 'أرسلوا العنوان', dueAt: due(), ...over });

describe('The owner party portal: the conversation of a request (FR-272)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await portalWorld(t, 'مشروع المحادثات');
    const cookie = await world.signIn();
    const post = (path: string, body: object = {}) => world.door.post(`${world.portal}/${path}`).set('Cookie', cookie).send(body);
    const request = async (over: Record<string, unknown> = {}) => (await world.agent.post(`${world.base}/requests`).send(team(over)).expect(201)).body.id as string;
    return { ...world, cookie, post, request };
  }

  it('FR-272: the owner party writes and answers in a shared request; the team sees it with the writer\'s name on the owner side; the action is recorded', async () => {
    const { post, request, get, cookie, agent, base, project } = await setup();
    const id = await request();
    await agent.post(`${base}/requests/${id}/messages`).send({ body: 'من الفريق' }).expect(201);
    const first = (await post(`requests/${id}/messages`, { body: 'تم إرسال العنوان' }).expect(201)).body.id as string;
    await post(`requests/${id}/messages`, { body: 'شكرًا', parentId: first }).expect(201);
    const read = (await get(`requests/${id}/messages`, cookie).expect(200)).body as { body: string; side: string; mine: boolean; parentId: string | null; authorNameAr: string }[];
    expect(read.map((m) => [m.side, m.body, m.mine])).toEqual([['team', 'من الفريق', false], ['owner', 'تم إرسال العنوان', true], ['owner', 'شكرًا', true]]);
    expect(read[2]!.parentId).toBe(first);
    expect(read[1]!.authorNameAr).toBe('مندوب العميل');
    const seen = (await agent.get(`${base}/requests/${id}/messages`).expect(200)).body as { side: string; author: { nameAr: string } | null }[];
    expect(seen.filter((m) => m.side === 'owner').map((m) => m.author?.nameAr)).toEqual(['مندوب العميل', 'مندوب العميل']);
    const done = (await t.app.get(ProjectPortalRepository).actions(project.id)).filter((a) => a.action === 'request_message');
    expect(done).toHaveLength(2);
    expect(done[0]).toMatchObject({ targetKind: 'request', targetId: id, name: 'مندوب العميل' });
  });

  it('FR-272: validation: an empty or too long text, an unknown field and a reply to a message of nowhere are refused', async () => {
    const { post, request } = await setup();
    const id = await request();
    await post(`requests/${id}/messages`, { body: '   ' }).expect(400);
    await post(`requests/${id}/messages`, { body: 'x'.repeat(2001) }).expect(400);
    await post(`requests/${id}/messages`, { body: 'نص', extra: 1 }).expect(400);
    await post(`requests/${id}/messages`, { body: 'نص', parentId: UNKNOWN }).expect(404);
  });

  it('FR-272: a request that is not shared, one that does not exist, and a call without the owner party\'s session give nothing', async () => {
    const { post, request, get, cookie, world } = await setup().then((s) => ({ ...s, world: s }));
    const hidden = await request({ sharedWithOwner: false });
    await post(`requests/${hidden}/messages`, { body: 'نص' }).expect(404);
    await get(`requests/${hidden}/messages`, cookie).expect(404);
    await post(`requests/${UNKNOWN}/messages`, { body: 'نص' }).expect(404);
    await world.door.post(`${world.portal}/requests/${hidden}/messages`).send({ body: 'نص' }).expect(401);
    await world.door.get(`${world.portal}/requests/${hidden}/messages`).expect(401);
  });
});
