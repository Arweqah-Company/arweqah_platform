import { describe, expect, it } from 'vitest';
import { ProjectPortalRepository } from '../src/modules/projects/domain/contracts/project-portal.repository';
import { portalWorld } from './helpers/portal-world';
import { PNG, due, UNKNOWN } from './helpers/project-request-fixtures';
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

  it('FR-267: what the team recorded for the owner party reaches the portal marked as recorded by the team, and the owner party\'s own message is not', async () => {
    const { post, request, get, cookie, agent, base } = await setup();
    const id = await request({ type: 'info' });
    await agent.post(`${base}/requests/${id}/messages`).send({ body: 'قالوا هاتفيًا: تم', onBehalf: true }).expect(201);
    await post(`requests/${id}/messages`, { body: 'بنفسنا' }).expect(201);
    const read = (await get(`requests/${id}/messages`, cookie).expect(200)).body as { body: string; side: string; recordedByTeam: boolean; mine: boolean; authorNameAr: string }[];
    expect(read.map((m) => [m.side, m.recordedByTeam, m.mine])).toEqual([['owner', true, false], ['owner', false, true]]);
    expect(read[0]!.authorNameAr).not.toBe('مندوب العميل');
  });

  it('FR-272: validation: an empty or too long text, an unknown field and a reply to a message of nowhere are refused', async () => {
    const { post, request } = await setup();
    const id = await request();
    await post(`requests/${id}/messages`, { body: '   ' }).expect(422);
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

  it('FR-272: files come with the message (multipart): the owner party and the team read them and download them; a type that is not allowed and an empty message are refused', async () => {
    const { door, portal, cookie, request, get, agent, base } = await setup();
    const id = await request();
    const send = () => door.post(`${portal}/requests/${id}/messages`).set('Cookie', cookie);
    const made = (await send().field('body', 'الهوية مرفقة').attach('files', PNG, 'id.png').expect(201)).body.id as string;
    const read = (await get(`requests/${id}/messages`, cookie).expect(200)).body as { id: string; files: { id: string; name: string; contentType: string | null }[] }[];
    const file = read.find((m) => m.id === made)!.files[0]!;
    expect(file).toMatchObject({ name: 'id.png', contentType: 'image/png' });
    const base_ = `requests/${id}/messages/${made}/files/${file.id}`;
    expect((await get(`${base_}/content`, cookie).expect(200)).body.length ?? 1).toBeGreaterThan(0);
    await get(`${base_}/preview`, cookie).expect(200);
    const seen = (await agent.get(`${base}/requests/${id}/messages`).expect(200)).body as { id: string; side: string; files: { name: string }[] }[];
    expect(seen.find((m) => m.id === made)).toMatchObject({ side: 'owner', files: [{ name: 'id.png' }] });
    await agent.get(`${base}/requests/${id}/messages/${made}/files/${file.id}/content`).expect(200);
    await send().field('body', 'x').attach('files', Buffer.from('MZ not allowed'), 'run.exe').expect(422);
    await send().field('body', '').expect(422);
    const hidden = await request({ sharedWithOwner: false });
    await get(`requests/${hidden}/messages/${made}/files/${file.id}/content`, cookie).expect(404);
    await get(`requests/${id}/messages/${UNKNOWN}/files/${file.id}/content`, cookie).expect(404);
    await door.get(`${portal}/${base_}/content`).expect(401);
  });
});
