import type { ChatThreadDto, PortalChatsDto } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { PortalActionNoticeService } from '../src/modules/projects/application/services/portal-action-notice.service';
import { portalWorld } from './helpers/portal-world';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { useTestApp } from './setup/test-app';

describe('The owner party answers a shared message from the portal (FR-277)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await portalWorld(t, 'مشروع الرد');
    const cookie = await world.signIn();
    const send = async (body: string, over: Record<string, unknown> = {}) => (await world.agent.post(`${world.base}/chat/project/messages`).send({ body, ...over }).expect(201)).body.id as string;
    const reply = (id: string, body: unknown, cookieValue = cookie) => world.door.post(`${world.portal}/chats/${id}/reply`).set('Cookie', cookieValue).send(body as object);
    const shown = async () => (await world.get('chats', cookie).expect(200)).body as PortalChatsDto;
    return { ...world, cookie, send, reply, shown };
  }

  it('FR-277: an answer to a shared message shows to the owner party and to the team, marked as the owner party', async () => {
    const { share, send, reply, shown, agent, base } = await setup();
    const shared = await send('تحديث للعميل', { sharedWithOwner: true });
    await share(['chats']);
    const made = (await reply(shared, { body: ' وصلنا التحديث ' }).expect(201)).body as { id: string };
    const rows = (await shown()).rows;
    expect(rows.map((r) => [r.body, r.parentId, r.side, r.mine, r.author])).toEqual([['تحديث للعميل', null, 'team', false, expect.any(String)], ['وصلنا التحديث', shared, 'owner', true, 'مندوب العميل']]);
    const thread = (await agent.get(`${base}/chat/project`).expect(200)).body as ChatThreadDto;
    const answer = thread.messages.find((m) => m.id === made.id)!;
    expect(answer).toMatchObject({ side: 'owner', ownerName: 'مندوب العميل', author: null, sharedWithOwner: true, mine: false, parentId: shared });
    expect(thread.thread.lastAuthor).toBe('مندوب العميل');
    expect(thread.thread.unread).toBe(1);
  });

  it('FR-277: a message that is not shared, deleted, unknown or in the section that is not shared gets 404', async () => {
    const { share, send, reply, agent, base } = await setup();
    const hidden = await send('داخلية');
    const gone = await send('ستُحذف', { sharedWithOwner: true });
    await reply(gone, { body: 'x' }).expect(404);
    await share(['chats']);
    await reply(hidden, { body: 'x' }).expect(404);
    await agent.delete(`${base}/chat/project/messages/${gone}`).expect(204);
    await reply(gone, { body: 'x' }).expect(404);
    await reply(UNKNOWN, { body: 'x' }).expect(404);
  });

  it('FR-277: an empty text, a long one or another field is refused; no session is 401', async () => {
    const { share, send, reply, door, portal } = await setup();
    const shared = await send('للعميل', { sharedWithOwner: true });
    await share(['chats']);
    await reply(shared, { body: '   ' }).expect(400);
    await reply(shared, { body: 'a'.repeat(4001) }).expect(400);
    await reply(shared, { body: 'ok', parentId: UNKNOWN }).expect(400);
    await door.post(`${portal}/chats/${shared}/reply`).send({ body: 'ok' }).expect(401);
  });

  it('FR-277: the answer is recorded with who wrote it, and its notice goes to the manager and to the writer of the message', async () => {
    const { share, send, reply, project, manager } = await setup();
    const shared = await send('للعميل', { sharedWithOwner: true });
    await share(['chats']);
    const made = (await reply(shared, { body: 'تم الاطلاع' }).expect(201)).body as { id: string };
    const db = t.app.get(DataSource);
    const [action] = (await db.query('SELECT action, target_kind AS "targetKind", target_id AS "targetId", name FROM project_portal_actions WHERE project_id = $1', [project.id])) as { action: string; targetKind: string; targetId: string; name: string }[];
    expect(action).toMatchObject({ action: 'chat_reply', targetKind: 'chat', targetId: made.id, name: 'مندوب العميل' });
    const writer = await t.factories.user({ grants: [] });
    await t.app.get(PortalActionNoticeService).notify({ projectId: project.id, action: 'chat_reply', targetKind: 'chat', targetId: made.id, title: 'تم الاطلاع', name: 'مندوب العميل', alsoUserIds: [writer.id] });
    for (const id of [manager.id, writer.id]) {
      const rows = (await db.query('SELECT link FROM notifications WHERE user_id = $1', [id])) as { link: string }[];
      expect(rows.map((r) => r.link)).toContain(`/projects/${project.id}/chat`);
    }
  });
});
