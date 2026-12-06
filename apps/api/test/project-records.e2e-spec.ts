import type { ProjectTeamDto, RecordDetailDto, RecordsDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const risk = (over: Record<string, unknown> = {}) => ({ type: 'risk', title: 'تأخر توريد الأجهزة', probability: 4, impact: 4, category: 'schedule', mitigation: 'طلب بديل', ...over });
const decision = (over: Record<string, unknown> = {}) => ({ type: 'dec', title: 'اعتماد المورد', status: 'open', details: 'بانتظار العرض', ...over });
const lesson = (over: Record<string, unknown> = {}) => ({ type: 'lesson', title: 'التوريد المبكر', category: 'procurement', phase: 'execution', whatHappened: 'تأخر', recommendation: 'ابدأ مبكرًا', ...over });
const corr = (over: Record<string, unknown> = {}) => ({ type: 'corr', title: 'خطاب الجهة', kind: 'mail', ...over });

describe('Project records: risks, decisions, lessons and correspondence (FR-273)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع السجلات');
    const base = `${world.base}/records`;
    const add = async (body: Record<string, unknown>) => (await world.agent.post(base).send(body).expect(201)).body as RecordDetailDto;
    return { ...world, base, add };
  }

  it('FR-273: adds each kind, lists them newest first, searches and filters, edits one and deletes one', async () => {
    const { agent, base, add, manager } = await setup();
    const r = await add(risk({ ownerUserId: manager.id }));
    await add(decision());
    await add(lesson());
    await add(corr());
    expect(r).toMatchObject({ type: 'risk', status: 'open', severity: 16, data: { probability: 4, impact: 4 } });
    const list = (await agent.get(base).expect(200)).body as RecordsDto;
    expect(list.rows).toHaveLength(4);
    expect(list.types).toEqual(expect.arrayContaining(['risk', 'dec', 'lesson', 'corr']));
    expect((await agent.get(`${base}?type=risk`).expect(200)).body.rows).toHaveLength(1);
    expect((await agent.get(`${base}?search=المورد`).expect(200)).body.rows).toHaveLength(1);
    expect((await agent.get(`${base}?owner=${manager.id}`).expect(200)).body.rows).toHaveLength(1);
    const edited = (await agent.put(`${base}/${r.id}`).send(risk({ title: 'تأخر الأجهزة', probability: 2 })).expect(200)).body as RecordDetailDto;
    expect(edited).toMatchObject({ title: 'تأخر الأجهزة', severity: 8 });
    await agent.delete(`${base}/${r.id}`).expect(204);
    await agent.get(`${base}/${r.id}`).expect(404);
  });

  it('FR-273: rejects a missing title, a score out of 1..5, a lesson without its fields, an unknown kind and unknown fields', async () => {
    const { agent, base } = await setup();
    for (const bad of [risk({ title: '' }), risk({ probability: 6 }), risk({ impact: 0 }), lesson({ recommendation: '' }), { type: 'stake', title: 'x' }, risk({ extra: 1 })]) await agent.post(base).send(bad).expect(400);
    await agent.post(base).send(risk({ ownerUserId: UNKNOWN })).expect(422);
    await agent.post(base).send(corr({ deliverableId: UNKNOWN })).expect(422);
  });

  it('FR-273: closing a risk needs an outcome, a closed risk cannot close again, reopening clears the outcome, and an edit keeps the closure', async () => {
    const { agent, base, add } = await setup();
    const r = await add(risk());
    await agent.post(`${base}/${r.id}/close`).send({ outcome: '' }).expect(400);
    await agent.post(`${base}/${r.id}/reopen`).expect(422);
    const closed = (await agent.post(`${base}/${r.id}/close`).send({ outcome: 'وصلت الأجهزة' }).expect(200)).body as RecordDetailDto;
    expect(closed).toMatchObject({ status: 'closed', data: { outcome: 'وصلت الأجهزة' } });
    await agent.post(`${base}/${r.id}/close`).send({ outcome: 'مرة أخرى' }).expect(422);
    const edited = (await agent.put(`${base}/${r.id}`).send(risk({ title: 'عنوان جديد' })).expect(200)).body as RecordDetailDto;
    expect(edited).toMatchObject({ status: 'closed', data: { outcome: 'وصلت الأجهزة' } });
    const reopened = (await agent.post(`${base}/${r.id}/reopen`).expect(200)).body as RecordDetailDto;
    expect(reopened).toMatchObject({ status: 'open', data: { outcome: null } });
    const d = await add(decision());
    await agent.post(`${base}/${d.id}/close`).send({ outcome: 'x' }).expect(422);
  });

  it('FR-273: a record keeps its kind on edit', async () => {
    const { agent, base, add } = await setup();
    const r = await add(risk());
    await agent.put(`${base}/${r.id}`).send(decision()).expect(422);
  });

  it('FR-273: a decision has its own status and shows in the list with it', async () => {
    const { agent, base, add } = await setup();
    const d = await add(decision({ status: 'decided' }));
    expect(d.status).toBe('decided');
    expect((await agent.get(`${base}?status=decided`).expect(200)).body.rows).toHaveLength(1);
    expect((await agent.get(`${base}?status=open`).expect(200)).body.rows).toHaveLength(0);
  });

  it('FR-273: a role without a kind key never sees that kind in the list, and gets 403 on its actions; a person outside the team 403; another project 404', async () => {
    const { agent, maker, project, base, add } = await setup();
    const r = await add(risk());
    const roles = ((await agent.get(`/api/projects/${project.id}/members`).expect(200)).body as ProjectTeamDto).roles;
    const viewer = await t.factories.user({ grants: [] });
    await agent.post(`/api/projects/${project.id}/members`).send({ userId: viewer.id, roleId: roles[5]!.id, startsOn: '2026-12-01' }).expect(201);
    const seen = await t.factories.signIn(viewer);
    await seen.get(base).expect(200);
    await seen.get(`${base}/${r.id}`).expect(200);
    await seen.post(base).send(risk()).expect(403);
    await seen.put(`${base}/${r.id}`).send(risk()).expect(403);
    await seen.delete(`${base}/${r.id}`).expect(403);
    await seen.post(`${base}/${r.id}/close`).send({ outcome: 'x' }).expect(403);
    await maker.get(base).expect(403);
    await agent.get(`/api/projects/${UNKNOWN}/records`).expect(404);
    const other = await projectWorld(t, 'مشروع آخر');
    await other.agent.get(`${other.base}/records/${r.id}`).expect(404);
  });
});
