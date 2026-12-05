import type { PlanDto, ProjectContractPageDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const PLAN = { items: [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج أول' }, { level: 2, name: 'نشاط' }, { level: 3, name: 'ورقة', start: '2026-12-06', end: '2026-12-10' }] };
const CONTRACT = { contractNo: 'C-2026-001', signedOn: '2026-11-20', value: 100_000, vatPercent: 15, party: 'شركة العميل', ourRole: 'solo' };
const change = (over: Record<string, unknown> = {}) => ({ title: 'زيادة الكمية', category: 'commercial', requestedOn: '2026-12-01', valueImpact: 10_000, durationImpact: 5, ...over });

describe('Project contract and change requests (FR-271)', () => {
  const t = useTestApp();

  async function setup(withContract = true) {
    const world = await projectWorld(t, 'مشروع العقد');
    const plan = (await world.agent.put(`${world.base}/plan`).send(PLAN).expect(200)).body as PlanDto;
    if (withContract) await world.agent.put(`${world.base}/contract`).send(CONTRACT).expect(204);
    const read = async () => (await world.agent.get(`${world.base}/contract`).expect(200)).body as ProjectContractPageDto;
    return { ...world, deliverable: plan.rows.find((r) => r.level === 1)!.id, stage: plan.rows[0]!.id, read };
  }

  it('FR-271: adds the contract and reads it with the four figures, the dates, the months and the deliverables', async () => {
    const { read } = await setup();
    const page = await read();
    expect(page.contract).toMatchObject({ contractNo: 'C-2026-001', value: 100_000, vatPercent: 15, party: 'شركة العميل', ourRole: 'solo' });
    expect(page).toMatchObject({ approvedImpact: 0, currentValue: 100_000, changes: [] });
    expect(page.deliverables.map((d) => [d.code, d.name])).toEqual([['1.1', 'مخرج أول']]);
  });

  it('FR-271: a project without a contract shows none; the value is locked once it exists but the details can change', async () => {
    const { agent, base, read } = await setup(false);
    expect((await read()).contract).toBeNull();
    await agent.put(`${base}/contract`).send(CONTRACT).expect(204);
    await agent.put(`${base}/contract`).send({ ...CONTRACT, value: 120_000 }).expect(422);
    await agent.put(`${base}/contract`).send({ ...CONTRACT, party: 'جهة أخرى' }).expect(204);
    expect((await read()).contract?.party).toBe('جهة أخرى');
    await agent.put(`${base}/contract`).send({ ...CONTRACT, contractNo: '' }).expect(400);
  });

  it('FR-271: a change request goes draft → sent → approved and moves the current value; a rejected one does not', async () => {
    const { agent, base, deliverable, read } = await setup();
    const id = (await agent.post(`${base}/changes`).send(change({ deliverableIds: [deliverable] })).expect(201)).body.id as string;
    expect((await read()).changes[0]).toMatchObject({ seq: 1, status: 'draft', valueImpact: 10_000, durationImpact: 5, deliverables: [{ code: '1.1' }] });
    await agent.post(`${base}/changes/${id}/approve`).expect(422);
    await agent.post(`${base}/changes/${id}/send`).expect(204);
    await agent.post(`${base}/changes/${id}/approve`).expect(204);
    expect(await read()).toMatchObject({ approvedImpact: 10_000, currentValue: 110_000 });
    const other = (await agent.post(`${base}/changes`).send(change({ title: 'تخفيض', valueImpact: -2_000, send: true })).expect(201)).body.id as string;
    await agent.post(`${base}/changes/${other}/reject`).expect(204);
    expect(await read()).toMatchObject({ approvedImpact: 10_000, currentValue: 110_000 });
    await agent.post(`${base}/changes/${id}/reject`).expect(422);
  });

  it('FR-271: only a draft is edited or deleted; numbers stay unique when requests are made together', async () => {
    const { agent, base, read } = await setup();
    const ids = await Promise.all([1, 2, 3].map(async () => (await agent.post(`${base}/changes`).send(change()).expect(201)).body.id as string));
    expect((await read()).changes.map((c) => c.seq).sort()).toEqual([1, 2, 3]);
    await agent.put(`${base}/changes/${ids[0]}`).send(change({ title: 'عنوان معدل', send: true })).expect(204);
    await agent.put(`${base}/changes/${ids[0]}`).send(change()).expect(422);
    await agent.delete(`${base}/changes/${ids[0]}`).expect(422);
    await agent.delete(`${base}/changes/${ids[1]}`).expect(204);
    await agent.delete(`${base}/changes/${ids[1]}`).expect(404);
    await agent.post(`${base}/changes`).send(change()).expect(201);
    expect((await read()).changes.map((c) => c.seq).sort()).toEqual([1, 3, 4]);
  });

  it('FR-271: validates a change request: title, date, amount, strict fields, deliverables of the plan, and a contract must exist', async () => {
    const { agent, base, stage } = await setup();
    await agent.post(`${base}/changes`).send(change({ title: 'ab' })).expect(400);
    await agent.post(`${base}/changes`).send(change({ requestedOn: 'x' })).expect(400);
    await agent.post(`${base}/changes`).send({ title: 'بلا أثر', requestedOn: '2026-12-01' }).expect(400);
    await agent.post(`${base}/changes`).send(change({ extra: 1 })).expect(400);
    await agent.post(`${base}/changes`).send(change({ deliverableIds: [stage] })).expect(422);
    await agent.post(`${base}/changes`).send(change({ deliverableIds: [UNKNOWN] })).expect(422);
    const none = await setup(false);
    await none.agent.post(`${none.base}/changes`).send(change()).expect(422);
  });

  it('FR-271: someone who is not on the team gets 403 on every route, an unknown project 404, an unknown request 404', async () => {
    const { agent, maker, base } = await setup();
    await maker.get(`${base}/contract`).expect(403);
    await maker.put(`${base}/contract`).send(CONTRACT).expect(403);
    await maker.post(`${base}/changes`).send(change()).expect(403);
    await maker.post(`${base}/changes/${UNKNOWN}/approve`).expect(403);
    await maker.delete(`${base}/changes/${UNKNOWN}`).expect(403);
    await maker.get(`/api/projects/${UNKNOWN}/contract`).expect(404);
    await agent.post(`${base}/changes/${UNKNOWN}/send`).expect(404);
  });
});
