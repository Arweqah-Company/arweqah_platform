import { CorePermission, type ProjectRequestDto } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { due, PNG, UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const body = (over: Record<string, unknown> = {}) => ({ type: 'approval', title: 'اعتماد التصميم', description: 'نرجو الاعتماد', dueAt: due(), ...over });

describe('Project requests: team side (FR-267)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع الطلبات', [CorePermission.ProjectsRequestsView]);
    const base = `${world.base}/requests`;
    const list = async () => (await world.agent.get(base).expect(200)).body as ProjectRequestDto[];
    const make = async (over: Record<string, unknown> = {}) => (await world.agent.post(base).send(body(over)).expect(201)).body.id as string;
    return { ...world, base, list, make };
  }

  it('FR-267: creates a request with the next number, default priority medium, shared with the owner party, and lists it', async () => {
    const { agent, make, list } = await setup();
    await make();
    await make({ type: 'info', title: 'معلومة' });
    const rows = await list();
    expect(rows.map((r) => [r.seq, r.type, r.priority, r.sharedWithOwner, r.holder, r.step])).toEqual([[1, 'approval', 'medium', true, 'team', 0], [2, 'info', 'medium', true, 'owner', 0]]);
    expect(rows[0]!.actions.map((a) => a.action)).toEqual(['created']);
    expect(agent).toBeTruthy();
  });

  it('FR-267: numbers stay unique when requests are created together and never repeat after a delete', async () => {
    const { agent, base, make, list } = await setup();
    await Promise.all([make(), make(), make()]);
    expect((await list()).map((r) => r.seq).sort()).toEqual([1, 2, 3]);
    const last = (await list()).find((r) => r.seq === 3)!;
    await agent.delete(`${base}/${last.id}`).expect(204);
    await make();
    expect((await list()).map((r) => r.seq).sort()).toEqual([1, 2, 4]);
  });

  it('FR-267: validates the input: title, type, due date, strict fields, at most ten files', async () => {
    const { agent, base } = await setup();
    await agent.post(base).send(body({ title: '' })).expect(400);
    await agent.post(base).send(body({ type: 'other' })).expect(400);
    await agent.post(base).send(body({ dueAt: 'tomorrow' })).expect(400);
    await agent.post(base).send(body({ extra: 1 })).expect(400);
    await agent.post(base).send(body({ fileIds: Array.from({ length: 11 }, () => UNKNOWN) })).expect(400);
  });

  it('FR-267: a team approval goes team → owner party → done; the team moves its own step only, the owner answer is recorded with the owner side', async () => {
    const { agent, base, make, list } = await setup();
    const id = await make();
    await agent.post(`${base}/${id}/advance`).expect(204);
    expect((await list())[0]).toMatchObject({ step: 1, holder: 'owner' });
    expect((await agent.post(`${base}/${id}/advance`).expect(422)).body.code).toBe('PROJECT_REQUEST_TURN');
    await agent.post(`${base}/${id}/respond`).send({ via: 'phone', decision: 'accept', note: 'تم' }).expect(204);
    const done = (await list())[0]!;
    expect(done).toMatchObject({ step: 2, holder: null });
    expect(done.actions.map((a) => [a.action, a.side])).toEqual([['created', 'team'], ['advanced', 'team'], ['responded', 'owner']]);
    expect((await agent.post(`${base}/${id}/advance`).expect(422)).body.code).toBe('PROJECT_REQUEST_CLOSED');
  });

  it('FR-267: recording the owner party\'s answer needs how it arrived; the action keeps who recorded it and how', async () => {
    const { agent, base, make, list, manager } = await setup();
    const id = await make();
    await agent.post(`${base}/${id}/advance`).expect(204);
    await agent.post(`${base}/${id}/respond`).send({ decision: 'accept' }).expect(400);
    await agent.post(`${base}/${id}/respond`).send({ decision: 'accept', via: 'fax' }).expect(400);
    await agent.post(`${base}/${id}/respond`).send({ decision: 'accept', via: 'meeting', note: 'وافقوا في الاجتماع' }).expect(204);
    const done = (await list())[0]!;
    const recorded = done.actions.at(-1)!;
    expect(recorded).toMatchObject({ action: 'responded', side: 'owner', params: { via: 'meeting', note: 'وافقوا في الاجتماع' } });
    expect(recorded.actor?.userId).toBe(manager.id);
  });

  it('FR-267: an owner rejection needs a reason, keeps the step and is flagged until the team moves on; it only exists for an approval', async () => {
    const { agent, base, make, list } = await setup();
    const id = await make();
    await agent.post(`${base}/${id}/advance`).expect(204);
    await agent.post(`${base}/${id}/respond`).send({ via: 'phone', decision: 'reject' }).expect(400);
    await agent.post(`${base}/${id}/respond`).send({ via: 'phone', decision: 'reject', note: 'يلزم تعديل' }).expect(204);
    expect((await list())[0]).toMatchObject({ step: 1, rejectedByOwner: true });
    const info = await make({ type: 'info' });
    await agent.post(`${base}/${info}/respond`).send({ via: 'phone', decision: 'reject', note: 'لا أوافق' }).expect(422);
  });

  it('FR-267: an information request goes owner party → owner party → team confirms → done', async () => {
    const { agent, base, make, list } = await setup();
    const id = await make({ type: 'info' });
    await agent.post(`${base}/${id}/respond`).send({ via: 'phone', decision: 'accept' }).expect(204);
    await agent.post(`${base}/${id}/respond`).send({ via: 'phone', decision: 'accept' }).expect(204);
    expect((await list())[0]).toMatchObject({ step: 2, holder: 'team' });
    await agent.post(`${base}/${id}/advance`).expect(204);
    expect((await list())[0]).toMatchObject({ step: 3, holder: null });
  });

  it('FR-267: the due date changes only with a reason; edit, cancel and share work; a closed request refuses changes', async () => {
    const { agent, base, make, list } = await setup();
    const id = await make();
    const later = new Date(Date.now() + 9 * 86_400_000).toISOString();
    await agent.put(`${base}/${id}/due`).send({ dueAt: later }).expect(400);
    await agent.put(`${base}/${id}/due`).send({ dueAt: later, reason: 'انتظار ملاحظات' }).expect(204);
    await agent.put(`${base}/${id}`).send({ priority: 'high', title: 'عنوان جديد' }).expect(204);
    await agent.put(`${base}/${id}/share`).send({ shared: false }).expect(204);
    expect((await list())[0]).toMatchObject({ priority: 'high', title: 'عنوان جديد', sharedWithOwner: false, dueReason: 'انتظار ملاحظات' });
    await agent.post(`${base}/${id}/cancel`).send({ reason: 'لم يعد مطلوبًا' }).expect(204);
    expect((await list())[0]).toMatchObject({ cancelled: true, holder: null });
    await agent.put(`${base}/${id}`).send({ title: 'عنوان آخر', priority: 'low' }).expect(422);
    await agent.post(`${base}/${id}/cancel`).send({}).expect(422);
  });

  it('FR-267: attaches an own upload, previews and downloads it, refuses someone else\'s upload; delete hides the request', async () => {
    const { agent, maker, base, make, list } = await setup();
    const id = await make();
    const mine = (await agent.post('/api/files').attach('file', PNG, 'a.png').expect(201)).body as { id: string };
    await agent.post(`${base}/${id}/files`).send({ fileId: mine.id }).expect(204);
    const file = (await list())[0]!.files[0]!;
    expect(file).toMatchObject({ name: 'a.png', contentType: 'image/png' });
    await agent.get(`${base}/${id}/files/${file.id}/preview`).expect(200);
    await agent.get(`${base}/${id}/files/${file.id}/content`).expect(200);
    await agent.get(`${base}/${id}/files/${UNKNOWN}/content`).expect(404);
    const theirs = (await maker.post('/api/files').attach('file', PNG, 'b.png').expect(201)).body as { id: string };
    await agent.post(`${base}/${id}/files`).send({ fileId: theirs.id }).expect(404);
    await agent.delete(`${base}/${id}`).expect(204);
    expect(await list()).toEqual([]);
    await agent.delete(`${base}/${id}`).expect(404);
  });

  it('FR-267: a request from the owner party can be assigned to a team member only, and the team cannot assign or share the other origin', async () => {
    const { agent, base, project, manager, list } = await setup();
    const ds = t.app.get(DataSource);
    const row = (await ds.query(`INSERT INTO project_requests (project_id, seq, type, origin, priority, title, description, due_at, step, shared_with_owner) VALUES ($1, 1, 'info', 'owner', 'medium', 'سؤال', '', now() + interval '2 days', 0, true) RETURNING id`, [project.id])) as { id: string }[];
    const id = row[0]!.id;
    expect((await list())[0]).toMatchObject({ origin: 'owner', holder: 'team' });
    await agent.put(`${base}/${id}/assignee`).send({ assigneeUserId: manager.id }).expect(204);
    expect((await list())[0]!.assignee?.userId).toBe(manager.id);
    expect((await agent.put(`${base}/${id}/assignee`).send({ assigneeUserId: UNKNOWN }).expect(422)).body.code).toBe('PROJECT_REQUEST_ASSIGNEE');
    expect((await agent.put(`${base}/${id}/share`).send({ shared: false }).expect(422)).body.code).toBe('PROJECT_REQUEST_ORIGIN');
    const mine = await agent.post(base).send(body()).expect(201);
    expect((await agent.put(`${base}/${mine.body.id}/assignee`).send({ assigneeUserId: manager.id }).expect(422)).body.code).toBe('PROJECT_REQUEST_ORIGIN');
  });

  it('FR-267: someone who is not on the team gets 403 on every route, an unknown project 404, an unknown request 404, and the project log records the changes', async () => {
    const { agent, maker, base, project, make } = await setup();
    const id = await make();
    await maker.get(base).expect(403);
    await maker.post(base).send(body()).expect(403);
    await maker.post(`${base}/${id}/advance`).expect(403);
    await maker.put(`${base}/${id}/due`).send({ dueAt: due(), reason: 'سبب' }).expect(403);
    await maker.delete(`${base}/${id}`).expect(403);
    await agent.get(`/api/projects/${UNKNOWN}/requests`).expect(404);
    await agent.post(`${base}/${UNKNOWN}/advance`).expect(404);
    await agent.post(`${base}/${id}/advance`).expect(204);
    const log = (await agent.get(`/api/projects/${project.id}/activity`).expect(200)).body as { action: string }[];
    expect(log.map((l) => l.action)).toEqual(expect.arrayContaining(['request_created', 'request_changed']));
  });
});
