import type { ChatMessageDto, ChatThreadDto, ChatThreadsDto, ProjectTeamDto } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { due, UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const risk = { type: 'risk', title: 'تأخر التوريد', probability: 4, impact: 4, category: 'schedule', mitigation: 'خطة' };

describe('Project conversations: the project thread and one thread per record (FR-277)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع المحادثات');
    const chat = `${world.base}/chat`;
    const send = async (ref: string, body: string, over: Record<string, unknown> = {}) => (await world.agent.post(`${chat}/${ref}/messages`).send({ body, ...over }).expect(201)).body.id as string;
    const thread = async (ref: string, as = world.agent) => (await as.get(`${chat}/${ref}`).expect(200)).body as ChatThreadDto;
    return { ...world, chat, send, thread };
  }

  it('FR-277: the inbox starts with the project thread, then the records, and a message appears with its author', async () => {
    const { agent, base, chat, send, thread, manager } = await setup();
    const record = (await agent.post(`${base}/records`).send(risk).expect(201)).body.id as string;
    const before = (await agent.get(`${chat}/threads`).expect(200)).body as ChatThreadsDto;
    expect(before.rows.map((r) => [r.ref, r.kind, r.unread])).toEqual([['project', 'project', 0], [record, 'record', 0]]);
    await send('project', 'مرحبًا بالفريق');
    await send(record, 'عن الخطر');
    const opened = await thread('project');
    expect(opened.messages).toHaveLength(1);
    expect(opened.messages[0]).toMatchObject({ body: 'مرحبًا بالفريق', mine: true, sharedWithOwner: false, author: { userId: manager.id } });
    const after = (await agent.get(`${chat}/threads`).expect(200)).body as ChatThreadsDto;
    expect(after.rows.find((r) => r.ref === record)).toMatchObject({ lastBody: 'عن الخطر', title: 'تأخر التوريد' });
  });

  it('FR-277: replies, edit and delete by the author, a deleted message keeps its place with no text', async () => {
    const { agent, chat, send, thread } = await setup();
    const first = await send('project', 'الأولى');
    await send('project', 'ردًا', { parentId: first });
    await agent.post(`${chat}/project/messages`).send({ body: 'رد على مجهول', parentId: UNKNOWN }).expect(404);
    await agent.put(`${chat}/project/messages/${first}`).send({ body: 'الأولى معدلة' }).expect(204);
    let messages = (await thread('project')).messages;
    expect(messages[0]).toMatchObject({ body: 'الأولى معدلة', edited: true });
    expect(messages[1]!.parentId).toBe(first);
    await agent.delete(`${chat}/project/messages/${first}`).expect(204);
    messages = (await thread('project')).messages;
    expect(messages[0]).toMatchObject({ deleted: true, body: '' });
    await agent.put(`${chat}/project/messages/${first}`).send({ body: 'بعد الحذف' }).expect(403);
  });

  it('FR-277: unread counts for the others, mentions, opening a thread and «mark all read»', async () => {
    const { agent, chat, send, project, base } = await setup();
    const roles = ((await agent.get(`${base}/members`).expect(200)).body as ProjectTeamDto).roles;
    const colleague = await t.factories.user({ grants: [] });
    await agent.post(`/api/projects/${project.id}/members`).send({ userId: colleague.id, roleId: roles[0]!.id, startsOn: '2026-12-01' }).expect(201);
    const other = await t.factories.signIn(colleague);
    await send('project', `انتبه {{mention:${colleague.id}}}`);
    await send('project', 'رسالة ثانية');
    const inbox = (await other.get(`${chat}/threads`).expect(200)).body as ChatThreadsDto;
    expect(inbox).toMatchObject({ unreadTotal: 2, mentionsTotal: 1 });
    expect((await agent.get(`${chat}/threads`).expect(200)).body.unreadTotal).toBe(0);
    await other.post(`${chat}/project/read`).expect(204);
    expect((await other.get(`${chat}/threads`).expect(200)).body).toMatchObject({ unreadTotal: 0, mentionsTotal: 0 });
    await send('project', 'ثالثة');
    await other.post(`${chat}/read-all`).expect(204);
    expect((await other.get(`${chat}/threads`).expect(200)).body.unreadTotal).toBe(0);
    const people = (await other.get(`${chat}/people?search=${encodeURIComponent('')}`).expect(200)).body as { id: string }[];
    expect(people.map((p) => p.id)).toContain(colleague.id);
  });

  it('FR-277: a message is visible to the client only when marked, and the mark can be taken off', async () => {
    const { agent, chat, send, thread } = await setup();
    const id = await send('project', 'للعميل', { sharedWithOwner: true });
    expect((await thread('project')).messages[0]!.sharedWithOwner).toBe(true);
    await agent.put(`${chat}/project/messages/${id}/share`).send({ shared: false }).expect(204);
    expect((await thread('project')).messages[0]!.sharedWithOwner).toBe(false);
    await agent.put(`${chat}/project/messages/${id}/share`).send({ shared: 'yes' }).expect(400);
  });

  it('FR-277: validation, unknown thread and message, and another project', async () => {
    const { agent, chat, base } = await setup();
    await agent.post(`${chat}/project/messages`).send({ body: '' }).expect(400);
    await agent.post(`${chat}/project/messages`).send({ body: 'x', extra: 1 }).expect(400);
    await agent.post(`${chat}/project/messages`).send({ body: 'x'.repeat(4001) }).expect(400);
    await agent.get(`${chat}/not-a-ref`).expect(400);
    await agent.get(`${chat}/${UNKNOWN}`).expect(404);
    await agent.post(`${chat}/${UNKNOWN}/messages`).send({ body: 'x' }).expect(404);
    await agent.delete(`${chat}/project/messages/${UNKNOWN}`).expect(404);
    await agent.get(`/api/projects/${UNKNOWN}/chat/threads`).expect(404);
    const other = await projectWorld(t, 'مشروع آخر');
    const record = (await agent.post(`${base}/records`).send(risk).expect(201)).body.id as string;
    await other.agent.get(`${other.base}/chat/${record}`).expect(404);
  });

  it('FR-277: a role without a key gets 403 on its action; a person outside the team 403', async () => {
    const { agent, chat, send, project, base } = await setup();
    const id = await send('project', 'رسالة');
    const roles = ((await agent.get(`${base}/members`).expect(200)).body as ProjectTeamDto).roles;
    const viewer = await t.factories.user({ grants: [] });
    await agent.post(`/api/projects/${project.id}/members`).send({ userId: viewer.id, roleId: roles[5]!.id, startsOn: '2026-12-01' }).expect(201);
    const seen = await t.factories.signIn(viewer);
    await seen.get(`${chat}/threads`).expect(200);
    const mine = (await seen.get(`${chat}/project`).expect(200)).body as ChatThreadDto;
    expect(mine.messages.map((m: ChatMessageDto) => m.id)).toContain(id);
    await seen.post(`${chat}/project/messages`).send({ body: 'ممنوع' }).expect(403);
    await seen.post(`${chat}/read-all`).expect(403);
    await seen.put(`${chat}/project/messages/${id}/share`).send({ shared: true }).expect(403);
    await seen.delete(`${chat}/project/messages/${id}`).expect(403);
    const outside = await t.factories.signIn(await t.factories.user({ grants: [] }));
    await outside.get(`${chat}/threads`).expect(403);
  });

  it('FR-277: a mention tells the mentioned person in the bell with a link to the thread, never the writer, and an edit tells only a new mention', async () => {
    const { agent, chat, send, project, base, manager } = await setup();
    const roles = ((await agent.get(`${base}/members`).expect(200)).body as ProjectTeamDto).roles;
    const [first, second] = [await t.factories.user({ grants: [] }), await t.factories.user({ grants: [] })];
    for (const user of [first, second]) await agent.post(`/api/projects/${project.id}/members`).send({ userId: user.id, roleId: roles[0]!.id, startsOn: '2026-12-01' }).expect(201);
    const db = t.app.get(DataSource);
    const links = async (id: string) => ((await db.query('SELECT link FROM notifications WHERE user_id = $1 AND link LIKE $2', [id, '%/chat?thread=%'])) as { link: string }[]).map((r) => r.link);
    const id = await send('project', `انتبه {{mention:${first.id}}} و {{mention:${manager.id}}}`);
    expect(await links(first.id)).toEqual([`/projects/${project.id}/chat?thread=project`]);
    expect(await links(manager.id)).toEqual([]);
    await agent.put(`${chat}/project/messages/${id}`).send({ body: `انتبه {{mention:${first.id}}} و {{mention:${second.id}}}` }).expect(204);
    expect(await links(first.id)).toHaveLength(1);
    expect(await links(second.id)).toHaveLength(1);
  });
  it('FR-281: a request shared with the owner party is a line of the inbox with its newest message; one kept internal is not', async () => {
    const { agent, base, chat } = await setup();
    const make = async (title: string, sharedWithOwner: boolean) => (await agent.post(`${base}/requests`).send({ type: 'info', title, description: 'وصف', dueAt: due(), sharedWithOwner }).expect(201)).body.id as string;
    const shared = await make('طلب مشارك', true);
    await make('طلب داخلي', false);
    await agent.post(`${base}/requests/${shared}/messages`).send({ body: 'رسالة في الطلب', fileIds: [] }).expect(201);
    const inbox = (await agent.get(`${chat}/threads`).expect(200)).body as ChatThreadsDto;
    const rows = inbox.rows.filter((r) => r.kind === 'request');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ ref: shared, title: 'طلب مشارك', seq: 1, lastBody: 'رسالة في الطلب', unread: 0 });
  });
});
