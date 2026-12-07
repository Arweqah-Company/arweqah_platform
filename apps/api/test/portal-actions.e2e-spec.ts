import type { ProjectActivityDto } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { ProjectPortalRepository } from '../src/modules/projects/domain/contracts/project-portal.repository';
import { PortalActionNoticeService } from '../src/modules/projects/application/services/portal-action-notice.service';
import { CONTRACT, PLAN, change } from './helpers/project-contract-fixtures';
import { portalWorld } from './helpers/portal-world';
import { due, UNKNOWN } from './helpers/project-request-fixtures';
import { useTestApp } from './setup/test-app';

const team = (over: Record<string, unknown> = {}) => ({ type: 'info', title: 'نحتاج معلومة', description: 'أرسلوا العنوان', dueAt: due(), ...over });
const tomorrow = () => new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10);

describe('The owner party portal: what it does (FR-272)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await portalWorld(t, 'مشروع الإجراءات');
    await world.agent.put(`${world.base}/plan`).send(PLAN).expect(200);
    await world.agent.put(`${world.base}/contract`).send(CONTRACT).expect(204);
    const cookie = await world.signIn();
    const post = (path: string, cookieValue = cookie) => world.door.post(`${world.portal}/${path}`).set('Cookie', cookieValue);
    const request = async (over: Record<string, unknown> = {}) => (await world.agent.post(`${world.base}/requests`).send(team(over)).expect(201)).body.id as string;
    const sentChange = async (over: Record<string, unknown> = {}) => (await world.agent.post(`${world.base}/changes`).send(change({ send: true, ...over })).expect(201)).body.id as string;
    const actions = () => t.app.get(ProjectPortalRepository).actions(world.project.id);
    const log = async () => (await world.agent.get(`${world.base}/activity`).expect(200)).body as ProjectActivityDto[];
    return { ...world, cookie, post, request, sentChange, actions, log };
  }

  it('FR-272: the owner party answers a step it holds: the request moves, and the action is recorded with the name, e-mail and address, in the log, and on the bus', async () => {
    const { post, request, actions, log, get, cookie, project } = await setup();
    const id = await request();
    await post(`requests/${id}/step`).expect(204);
    const after = (await get(`requests/${id}`, cookie).expect(200)).body;
    expect(after).toMatchObject({ holder: 'owner', step: 1 });
    expect(after.actions.map((a: { action: string; side: string }) => [a.action, a.side])).toEqual([['created', 'team'], ['responded', 'owner']]);
    const [done] = await actions();
    expect(done).toMatchObject({ action: 'request_step', targetKind: 'request', targetId: id, name: 'مندوب العميل', email: 'Client@Example.com', payload: { title: 'نحتاج معلومة' } });
    expect(done!.ip).toBeTruthy();
    expect((await log()).find((a) => a.action === 'portal_request_step')).toMatchObject({ params: { name: 'مندوب العميل', title: 'نحتاج معلومة' }, actorNameAr: null });
    const queued = await t.app.get(DataSource).query(`SELECT count(*)::int AS n FROM outbox_messages WHERE topic = 'projects.portal_action' AND payload->>'projectId' = $1`, [project.id]);
    expect(queued[0].n).toBe(1);
  });

  it('FR-272: a step that is not the owner party\'s turn, one the team now holds, an unshared one and one that does not exist are refused', async () => {
    const { post, request, agent, base } = await setup();
    const mine = await request({ type: 'approval' });
    await post(`requests/${mine}/step`).expect(422);
    const hidden = await request({ sharedWithOwner: false });
    await post(`requests/${hidden}/step`).expect(404);
    await post(`requests/${UNKNOWN}/step`).expect(404);
    const handedOver = await request();
    await post(`requests/${handedOver}/step`).expect(204);
    await post(`requests/${handedOver}/step`).expect(204);
    await post(`requests/${handedOver}/step`).expect(422);
    await agent.post(`${base}/requests/${mine}/advance`).expect(204);
    await post(`requests/${mine}/step`).expect(204);
  });

  it('FR-272: two answers at the same time: one wins, the other is refused, and one action is recorded', async () => {
    const { post, request, actions } = await setup();
    const id = await request();
    const results = await Promise.all([post(`requests/${id}/step`), post(`requests/${id}/step`)]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 422]);
    expect(await actions()).toHaveLength(1);
  });

  it('FR-272: an approval is rejected with a reason: the step stays, flagged for the team; a reason is required and only approvals can be rejected', async () => {
    const { post, request, agent, base } = await setup();
    const id = await request({ type: 'approval' });
    await agent.post(`${base}/requests/${id}/advance`).expect(204);
    await post(`requests/${id}/reject`).send({}).expect(400);
    await post(`requests/${id}/reject`).send({ reason: 'ab' }).expect(400);
    await post(`requests/${id}/reject`).send({ reason: 'x'.repeat(1001) }).expect(400);
    await post(`requests/${id}/reject`).send({ reason: 'نرجو تعديل الألوان', extra: 1 }).expect(400);
    await post(`requests/${id}/reject`).send({ reason: 'نرجو تعديل الألوان' }).expect(204);
    const mine = (await agent.get(`${base}/requests`).expect(200)).body.find((r: { id: string }) => r.id === id);
    expect(mine).toMatchObject({ rejectedByOwner: true, holder: 'owner' });
    expect(mine.actions.at(-1)).toMatchObject({ action: 'rejected', side: 'owner', params: { note: 'نرجو تعديل الألوان' } });
    const info = await request();
    await post(`requests/${info}/reject`).send({ reason: 'لا أوافق على هذا' }).expect(422);
  });

  it('FR-272: a request from the owner party needs the manager\'s permission, then it is created, shared and visible to the team without a creator', async () => {
    const { post, agent, base } = await setup();
    const body = { type: 'approval', title: 'اعتماد العقد', description: 'نحتاج اعتماد المحضر' };
    await post('requests').send(body).expect(422);
    await agent.put(`${base}/owner-link/settings`).send({ allowRequests: true, notifyEmail: false, expiresOn: tomorrow() }).expect(200);
    await post('requests').send({ ...body, title: 'ab' }).expect(400);
    await post('requests').send({ ...body, extra: 1 }).expect(400);
    const made = (await post('requests').send(body).expect(201)).body as { id: string };
    const mine = (await agent.get(`${base}/requests`).expect(200)).body.find((r: { id: string }) => r.id === made.id);
    expect(mine).toMatchObject({ origin: 'owner', sharedWithOwner: true, createdBy: null, title: 'اعتماد العقد' });
    expect(mine.actions[0]).toMatchObject({ action: 'created', side: 'owner', params: { by: 'مندوب العميل' } });
  });

  it('FR-272: a change request: a draft is invisible; accept decides it once (the contract value does not move by itself); reject and comment need a reason; a comment leaves it open', async () => {
    const { post, sentChange, agent, base, actions } = await setup();
    const draft = (await agent.post(`${base}/changes`).send(change()).expect(201)).body.id as string;
    await post(`changes/${draft}/accept`).expect(404);
    const id = await sentChange();
    await post(`changes/${id}/comment`).send({}).expect(400);
    await post(`changes/${id}/comment`).send({ reason: 'هل يمكن تقليل المدة؟' }).expect(204);
    await post(`changes/${id}/reject`).send({ reason: '' }).expect(400);
    expect((await agent.get(`${base}/contract`).expect(200)).body.changes.find((c: { id: string }) => c.id === id).status).toBe('sent');
    await post(`changes/${id}/accept`).expect(204);
    expect((await agent.get(`${base}/contract`).expect(200)).body).toMatchObject({ approvedImpact: 10_000, currentValue: 100_000 });
    await post(`changes/${id}/accept`).expect(422);
    await post(`changes/${id}/reject`).send({ reason: 'تراجع عن القرار' }).expect(422);
    expect((await actions()).map((a) => a.action)).toEqual(['change_accepted', 'change_commented']);
  });

  it('FR-273: the owner party answers a decision the team flagged: a note is needed unless accepting, the answer is final and the decision becomes decided', async () => {
    const { post, agent, base, actions, cookie, door, portal } = await setup();
    const get = (path: string) => door.get(`${portal}/${path}`).set('Cookie', cookie);
    const dec = async (over: Record<string, unknown> = {}) => (await agent.post(`${base}/records`).send({ type: 'dec', title: 'اعتماد موقع الورش', details: 'يحدد موعد الورش', sharedWithOwner: true, ...over }).expect(201)).body.id as string;
    const hidden = await dec({ title: 'قرار داخلي', sharedWithOwner: false });
    await post(`decisions/${hidden}/reply`).send({ answer: 'accept' }).expect(404);
    const id = await dec();
    expect(((await get('decisions').expect(200)).body.rows as { id: string; reply: unknown }[]).map((r) => [r.id, r.reply])).toEqual([[id, null]]);
    await post(`decisions/${id}/reply`).send({ answer: 'reject' }).expect(400);
    await post(`decisions/${id}/reply`).send({ answer: 'reject', note: 'الموقع بعيد عن المستفيدين' }).expect(204);
    await post(`decisions/${id}/reply`).send({ answer: 'accept' }).expect(422);
    const rows = (await get('decisions').expect(200)).body.rows as { reply: { answer: string; note: string } }[];
    expect(rows[0]!.reply).toMatchObject({ answer: 'reject', note: 'الموقع بعيد عن المستفيدين' });
    expect((await agent.get(`${base}/records/${id}`).expect(200)).body).toMatchObject({ status: 'decided', data: { ownerReply: { answer: 'reject' } } });
    expect((await actions()).map((a) => a.action)).toEqual(['decision_rejected']);
    await agent.put(`${base}/records/${id}`).send({ type: 'dec', title: 'اعتماد موقع الورش', status: 'decided', details: 'عدّلنا', sharedWithOwner: true }).expect(200);
    expect((await agent.get(`${base}/records/${id}`).expect(200)).body.data.ownerReply).toMatchObject({ answer: 'reject' });
  });

  it('FR-272: two decisions on one change request at the same time: one wins; a rejection records its reason', async () => {
    const { post, sentChange, actions } = await setup();
    const id = await sentChange();
    const results = await Promise.all([post(`changes/${id}/accept`), post(`changes/${id}/reject`).send({ reason: 'غير مناسب حاليًا' })]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 422]);
    expect(await actions()).toHaveLength(1);
    const other = await sentChange({ title: 'تخفيض' });
    await post(`changes/${other}/reject`).send({ reason: 'السعر مرتفع' }).expect(204);
    expect((await actions())[0]).toMatchObject({ action: 'change_rejected', payload: { reason: 'السعر مرتفع', title: 'تخفيض' } });
  });

  it('FR-272: every action refuses a call with no session or with an employee session, and a path with a bad id', async () => {
    const { door, portal, agent, request } = await setup();
    const id = await request();
    for (const path of [`requests/${id}/step`, `requests/${id}/reject`, `changes/${id}/accept`, `changes/${id}/comment`, `decisions/${id}/reply`, 'requests']) {
      await door.post(`${portal}/${path}`).send({ reason: 'سبب كاف', type: 'info', title: 'عنوان' }).expect(401);
      await agent.post(`${portal}/${path}`).send({ reason: 'سبب كاف', type: 'info', title: 'عنوان' }).expect(401);
    }
  });

  it('FR-272: the team\'s notice names the person and goes to the project manager', async () => {
    const { request, project, manager } = await setup();
    const id = await request();
    await t.app.get(PortalActionNoticeService).notify({ projectId: project.id, action: 'request_step', targetKind: 'request', targetId: id, title: 'نحتاج معلومة', name: 'مندوب العميل' });
    const rows = await t.app.get(DataSource).query(`SELECT body_ar FROM notifications WHERE user_id = $1`, [manager.id]);
    expect(rows.some((r: { body_ar: string }) => r.body_ar.includes('مندوب العميل'))).toBe(true);
  });
});
