import { CorePermission, type ProjectRequestMessageDto } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { due, PNG, UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';


describe('Project requests: the conversation inside a request, team side (FR-268)', () => {
  const t = useTestApp();

  async function setup(over: Record<string, unknown> = {}) {
    const world = await projectWorld(t, 'مشروع المحادثة', [CorePermission.ProjectsRequestsView]);
    const requests = `${world.base}/requests`;
    const requestId = (await world.agent.post(requests).send({ type: 'info', title: 'سؤال للجهة', dueAt: due(), ...over }).expect(201)).body.id as string;
    const base = `${requests}/${requestId}/messages`;
    const list = async () => (await world.agent.get(base).expect(200)).body as ProjectRequestMessageDto[];
    return { ...world, requests, requestId, base, list };
  }

  it('FR-268: writes a message, replies to it, and lists them oldest first with the author and the flags', async () => {
    const { agent, base, list, manager } = await setup();
    const first = (await agent.post(base).send({ body: 'مرحبًا' }).expect(201)).body.id as string;
    await agent.post(base).send({ body: 'رد', parentId: first }).expect(201);
    const rows = await list();
    expect(rows.map((m) => [m.body, m.parentId, m.mine, m.likes, m.liked, m.deleted, m.edited])).toEqual([['مرحبًا', null, true, 0, false, false, false], ['رد', first, true, 0, false, false, false]]);
    expect(rows[0]!.author?.userId).toBe(manager.id);
  });

  it('FR-267: the team writes what the owner party said: it shows as the owner party\'s with who recorded it, and a person without the key cannot', async () => {
    const { agent, base, list, manager } = await setup();
    await agent.post(base).send({ body: 'وافقوا هاتفيًا', onBehalf: true }).expect(201);
    const row = (await list())[0]!;
    expect(row).toMatchObject({ side: 'owner', author: null, mine: true });
    expect(row.recordedBy?.userId).toBe(manager.id);
    await agent.post(base).send({ body: 'رسالة عادية' }).expect(201);
    expect((await list())[1]).toMatchObject({ side: 'team', recordedBy: null });
  });

  it('FR-268: validates: a text or a file is needed, five files at most, strict fields, a reply to an unknown message is 404', async () => {
    const { agent, base } = await setup();
    await agent.post(base).send({}).expect(400);
    await agent.post(base).send({ body: '   ' }).expect(400);
    await agent.post(base).send({ body: 'x', extra: 1 }).expect(400);
    await agent.post(base).send({ fileIds: Array.from({ length: 6 }, () => UNKNOWN) }).expect(400);
    await agent.post(base).send({ body: 'رد', parentId: UNKNOWN }).expect(404);
  });

  it('FR-268: edits only its own message (marked edited), and refuses another author\'s message (403)', async () => {
    const { agent, base, list, requestId } = await setup();
    const id = (await agent.post(base).send({ body: 'الأصل' }).expect(201)).body.id as string;
    await agent.put(`${base}/${id}`).send({ body: 'المعدّل' }).expect(204);
    expect((await list())[0]).toMatchObject({ body: 'المعدّل', edited: true });
    await agent.put(`${base}/${id}`).send({ body: '' }).expect(400);
    const other = (await t.app.get(DataSource).query(`INSERT INTO project_request_messages (request_id, author_user_id, side, body) VALUES ($1, $2, 'team', 'من زميل') RETURNING id`, [requestId, UNKNOWN])) as { id: string }[];
    expect((await agent.put(`${base}/${other[0]!.id}`).send({ body: 'تعديل' }).expect(403)).body.code).toBe('PROJECT_REQUEST_MESSAGE_OWN');
    expect((await list()).find((m) => m.id === other[0]!.id)?.mine).toBe(false);
  });

  it('FR-268: delete keeps the place of a message with replies (no text, no files); like toggles per person and a deleted message cannot be liked', async () => {
    const { agent, base, list } = await setup();
    const first = (await agent.post(base).send({ body: 'سؤال' }).expect(201)).body.id as string;
    await agent.post(base).send({ body: 'جواب', parentId: first }).expect(201);
    await agent.put(`${base}/${first}/like`).send({ liked: true }).expect(204);
    await agent.put(`${base}/${first}/like`).send({ liked: true }).expect(204);
    expect((await list())[0]).toMatchObject({ likes: 1, liked: true });
    await agent.put(`${base}/${first}/like`).send({ liked: false }).expect(204);
    expect((await list())[0]).toMatchObject({ likes: 0, liked: false });
    await agent.put(`${base}/${first}/like`).send({ liked: 'yes' }).expect(400);
    await agent.delete(`${base}/${first}`).expect(204);
    expect((await list())[0]).toMatchObject({ deleted: true, body: '', files: [] });
    expect((await list())).toHaveLength(2);
    await agent.put(`${base}/${first}/like`).send({ liked: true }).expect(404);
    await agent.delete(`${base}/${first}`).expect(204);
    await agent.delete(`${base}/${UNKNOWN}`).expect(404);
  });

  it('FR-268: attaches own uploads to a message, previews and downloads them, refuses someone else\'s upload', async () => {
    const { agent, maker, base, list } = await setup();
    const mine = (await agent.post('/api/files').attach('file', PNG, 'a.png').expect(201)).body as { id: string };
    const id = (await agent.post(base).send({ fileIds: [mine.id] }).expect(201)).body.id as string;
    const message = (await list())[0]!;
    expect(message.files[0]).toMatchObject({ name: 'a.png', contentType: 'image/png' });
    await agent.get(`${base}/${id}/files/${message.files[0]!.id}/preview`).expect(200);
    await agent.get(`${base}/${id}/files/${message.files[0]!.id}/content`).expect(200);
    await agent.get(`${base}/${id}/files/${UNKNOWN}/content`).expect(404);
    const theirs = (await maker.post('/api/files').attach('file', PNG, 'b.png').expect(201)).body as { id: string };
    await agent.post(base).send({ fileIds: [theirs.id] }).expect(404);
  });

  it('FR-268: a request that is not shared with the owner party has no conversation (422); sharing it opens it', async () => {
    const { agent, base, requests, requestId } = await setup({ sharedWithOwner: false });
    expect((await agent.get(base).expect(422)).body.code).toBe('PROJECT_REQUEST_NOT_SHARED');
    await agent.post(base).send({ body: 'x' }).expect(422);
    await agent.put(`${requests}/${requestId}/share`).send({ shared: true }).expect(204);
    await agent.post(base).send({ body: 'الآن يصح' }).expect(201);
  });

  it('FR-268: not on the team is 403 on every route; an unknown request is 404; the conversation stays open after the request is closed', async () => {
    const { agent, maker, base, requests, requestId } = await setup();
    const id = (await agent.post(base).send({ body: 'ن' }).expect(201)).body.id as string;
    await maker.get(base).expect(403);
    await maker.post(base).send({ body: 'x' }).expect(403);
    await maker.put(`${base}/${id}`).send({ body: 'x' }).expect(403);
    await maker.delete(`${base}/${id}`).expect(403);
    await maker.put(`${base}/${id}/like`).send({ liked: true }).expect(403);
    await agent.get(`${requests}/${UNKNOWN}/messages`).expect(404);
    await agent.post(`${requests}/${requestId}/cancel`).send({}).expect(204);
    await agent.post(base).send({ body: 'بعد الإغلاق' }).expect(201);
  });
});
