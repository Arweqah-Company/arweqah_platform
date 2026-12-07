import type { ProjectTeamDto, TargetDetailDto, TargetsDto, TargetWorkUpdateDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const target = (over: Record<string, unknown> = {}) => ({ name: 'تنفيذ الورش', kind: 'support', indicator: 'ورش منفذة', unit: 'ورشة', targetValue: 12, ...over });

describe('Project targets: a target, its works and its achieved value (FR-274)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع المستهدفات');
    const base = `${world.base}/targets`;
    const work = (over: Record<string, unknown> = {}) => ({ name: 'ورش حوكمة', ownerUserId: world.manager.id, planned: 8, ...over });
    const add = async (over: Record<string, unknown> = {}) => (await world.agent.post(base).send(target(over)).expect(201)).body as TargetDetailDto;
    const read = async (id: string) => (await world.agent.get(`${base}/${id}`).expect(200)).body as TargetDetailDto;
    return { ...world, base, work, add, read };
  }

  it('FR-274: adds a target and reads it back with its figures, the main ones first, then edits it and deletes it', async () => {
    const { agent, base, add, read } = await setup();
    const support = await add();
    const main = await add({ name: 'اعتماد 24 مخرجًا', kind: 'main', indicator: 'مخرجات معتمدة', unit: 'مخرج', targetValue: 24 });
    expect(support).toMatchObject({ achieved: 0, percent: 0, source: 'works', worksCount: 0, unit: 'ورشة' });
    const list = (await agent.get(base).expect(200)).body as TargetsDto;
    expect(list.rows.map((r) => r.name)).toEqual(['اعتماد 24 مخرجًا', 'تنفيذ الورش']);
    expect(list.units).toEqual(expect.arrayContaining(['مخرج', 'ورشة']));
    expect((await agent.get(`${base}?search=الورش`).expect(200)).body.rows).toHaveLength(1);
    expect((await agent.get(`${base}?kind=main`).expect(200)).body.rows).toHaveLength(1);
    await agent.put(`${base}/${support.id}`).send({ ...target({ targetValue: 16 }), note: 'اتفق على 16' }).expect(422);
    const edited = (await agent.put(`${base}/${support.id}`).send({ ...target({ targetValue: 16 }), note: 'اتفق على 16', reason: { type: 'correction', note: 'خطأ في إدخال القيمة' } }).expect(200)).body as TargetDetailDto;
    expect(edited).toMatchObject({ targetValue: 16, note: 'اتفق على 16' });
    await agent.delete(`${base}/${main.id}`).expect(204);
    await agent.get(`${base}/${main.id}`).expect(404);
    expect((await read(support.id)).id).toBe(support.id);
  });

  it('FR-274: rejects a missing name, indicator, unit or value, a value below one, a period that ends before it starts, and unknown fields', async () => {
    const { agent, base } = await setup();
    for (const bad of [{ name: '' }, { indicator: '' }, { unit: '' }, { targetValue: 0 }, { targetValue: 1.5 }, { periodFrom: '2026-12-10', periodTo: '2026-12-01' }, { extra: 1 }, { kind: 'other' }]) await agent.post(base).send(target(bad)).expect(400);
    await agent.post(base).send(target({ ownerUserId: UNKNOWN })).expect(422);
  });

  it('FR-274: the achieved value is the sum of the achieved quantity of the direct works, and an indirect work adds nothing', async () => {
    const { agent, base, add, work, read } = await setup();
    const { id } = await add();
    const a = (await agent.post(`${base}/${id}/works`).send(work()).expect(201)).body.id as string;
    const b = (await agent.post(`${base}/${id}/works`).send(work({ name: 'ورش بناء الخطط', planned: 4 })).expect(201)).body.id as string;
    await agent.post(`${base}/${id}/works`).send(work({ name: 'حملة التسجيل', contribution: 'indirect', planned: 0, status: 'stalled' })).expect(201);
    await agent.post(`${base}/works/${a}/quantity`).send({ achieved: 3 }).expect(204);
    await agent.post(`${base}/works/${b}/quantity`).send({ achieved: 2, note: 'ورشتان' }).expect(204);
    const detail = await read(id);
    expect(detail).toMatchObject({ achieved: 5, percent: 42, worksCount: 3, plannedInWorks: 12 });
    expect(detail.works.find((w) => w.id === a)).toMatchObject({ achieved: 3, status: 'in_progress' });
  });

  it('FR-274: a quantity update logs who moved it from what to what, refuses the same value and an indirect work', async () => {
    const { agent, base, manager, add, work } = await setup();
    const { id } = await add();
    const direct = (await agent.post(`${base}/${id}/works`).send(work()).expect(201)).body.id as string;
    const indirect = (await agent.post(`${base}/${id}/works`).send(work({ name: 'غير مباشر', contribution: 'indirect', planned: 0 })).expect(201)).body.id as string;
    await agent.post(`${base}/works/${direct}/quantity`).send({ achieved: 2, note: 'الأولى' }).expect(204);
    await agent.post(`${base}/works/${direct}/quantity`).send({ achieved: 2 }).expect(422);
    await agent.post(`${base}/works/${direct}/quantity`).send({ achieved: 5 }).expect(204);
    await agent.post(`${base}/works/${indirect}/quantity`).send({ achieved: 1 }).expect(422);
    await agent.post(`${base}/works/${direct}/quantity`).send({ achieved: -1 }).expect(400);
    const log = (await agent.get(`${base}/works/${direct}/updates`).expect(200)).body as TargetWorkUpdateDto[];
    expect(log.map((u) => [u.from, u.to])).toEqual([[2, 5], [0, 2]]);
    expect(log[1]).toMatchObject({ note: 'الأولى', by: { nameAr: expect.any(String) } });
    expect(manager.id).toBeTruthy();
  });

  it('FR-274: a work needs an owner from the team and a planned quantity when direct; an achieved work stays direct', async () => {
    const { agent, base, add, work } = await setup();
    const { id } = await add();
    await agent.post(`${base}/${id}/works`).send(work({ name: '' })).expect(400);
    await agent.post(`${base}/${id}/works`).send(work({ planned: 0 })).expect(422);
    await agent.post(`${base}/${id}/works`).send(work({ ownerUserId: UNKNOWN })).expect(422);
    const w = (await agent.post(`${base}/${id}/works`).send(work()).expect(201)).body.id as string;
    await agent.post(`${base}/works/${w}/quantity`).send({ achieved: 1 }).expect(204);
    await agent.put(`${base}/works/${w}`).send(work({ contribution: 'indirect' })).expect(422);
    await agent.put(`${base}/works/${w}`).send(work({ name: 'ورش جديدة', planned: 10 })).expect(204);
    await agent.delete(`${base}/works/${w}`).expect(204);
    await agent.delete(`${base}/works/${w}`).expect(404);
  });

  it('FR-274: a manually measured target takes its value from the latest measurement by date and its works are indirect only', async () => {
    const { agent, base, add, work, read } = await setup();
    const { id } = await add({ name: 'رضا المستفيدين', unit: '%', targetValue: 90, source: 'manual' });
    await agent.post(`${base}/${id}/works`).send(work()).expect(422);
    await agent.post(`${base}/${id}/works`).send(work({ contribution: 'indirect', planned: 0 })).expect(201);
    await agent.post(`${base}/${id}/measurements`).send({ measuredOn: '2026-11-25', value: 81, note: 'استبيان ورشة التعريف' }).expect(201);
    const first = (await agent.post(`${base}/${id}/measurements`).send({ measuredOn: '2026-11-24', value: 76 }).expect(201)).body.id as string;
    const detail = await read(id);
    expect(detail).toMatchObject({ achieved: 81, percent: 90 });
    expect(detail.measurements.map((m) => [m.measuredOn, m.latest])).toEqual([['2026-11-25', true], ['2026-11-24', false]]);
    await agent.delete(`${base}/measurements/${first}`).expect(204);
    await agent.delete(`${base}/measurements/${first}`).expect(404);
    await agent.post(`${base}/${id}/measurements`).send({ measuredOn: 'bad', value: 5 }).expect(400);
  });

  it('FR-274: a measurement belongs to a manual target only, and the percent never passes 100', async () => {
    const { agent, base, add, work, read } = await setup();
    const { id } = await add({ targetValue: 2 });
    await agent.post(`${base}/${id}/measurements`).send({ measuredOn: '2026-11-25', value: 5 }).expect(422);
    const w = (await agent.post(`${base}/${id}/works`).send(work({ planned: 5 })).expect(201)).body.id as string;
    await agent.post(`${base}/works/${w}/quantity`).send({ achieved: 5 }).expect(204);
    expect(await read(id)).toMatchObject({ achieved: 5, percent: 100 });
  });

  it('FR-274: deleting a target deletes its works, their updates and its measurements', async () => {
    const { agent, base, add, work } = await setup();
    const { id } = await add();
    const w = (await agent.post(`${base}/${id}/works`).send(work()).expect(201)).body.id as string;
    await agent.post(`${base}/works/${w}/quantity`).send({ achieved: 1 }).expect(204);
    await agent.delete(`${base}/${id}`).expect(204);
    await agent.get(`${base}/works/${w}/updates`).expect(404);
  });

  it('FR-274: a team role without the key gets 403 per action, a person outside the team 403, another project 404', async () => {
    const { agent, maker, manager, project, base, add, work } = await setup();
    const { id } = await add();
    const w = (await agent.post(`${base}/${id}/works`).send(work()).expect(201)).body.id as string;
    const roles = ((await agent.get(`/api/projects/${project.id}/members`).expect(200)).body as ProjectTeamDto).roles;
    const viewer = await t.factories.user({ grants: [] });
    await agent.post(`/api/projects/${project.id}/members`).send({ userId: viewer.id, roleId: roles[5]!.id, startsOn: '2026-12-01' }).expect(201);
    const seen = await t.factories.signIn(viewer);
    await seen.get(base).expect(200);
    await seen.get(`${base}/${id}`).expect(200);
    await seen.post(base).send(target()).expect(403);
    await seen.put(`${base}/${id}`).send(target()).expect(403);
    await seen.delete(`${base}/${id}`).expect(403);
    await seen.post(`${base}/${id}/works`).send(work()).expect(403);
    await seen.post(`${base}/works/${w}/quantity`).send({ achieved: 1 }).expect(403);
    await seen.post(`${base}/${id}/measurements`).send({ measuredOn: '2026-12-01', value: 1 }).expect(403);
    await maker.get(base).expect(403);
    await maker.post(base).send(target()).expect(403);
    await agent.get(`/api/projects/${UNKNOWN}/targets`).expect(404);
    const other = await projectWorld(t, 'مشروع آخر');
    await other.agent.get(`${other.base}/targets/${id}`).expect(404);
    await other.agent.post(`${other.base}/targets/works/${w}/quantity`).send({ achieved: 1 }).expect(404);
    expect(manager.id).toBeTruthy();
  });
});
