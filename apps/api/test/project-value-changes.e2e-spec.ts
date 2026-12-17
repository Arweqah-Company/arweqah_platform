import { randomUUID } from 'node:crypto';
import type { ProjectContractPageDto, ValueChangeDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { CONTRACT, change } from './helpers/project-contract-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const item = (title: string, newValue: string, kind = 'contract_value') => ({ title, values: [{ kind, newValue }] });

describe('Reason for changing an agreed value (FR-275)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع الأسباب');
    await world.agent.put(`${world.base}/contract`).send(CONTRACT).expect(204);
    const read = async () => (await world.agent.get(`${world.base}/contract`).expect(200)).body as ProjectContractPageDto;
    /** A change request with the given items, sent and approved. */
    const approved = async (items: unknown[]) => {
      const id = (await world.agent.post(`${world.base}/changes`).send(change({ items, send: true })).expect(201)).body.id as string;
      await world.agent.post(`${world.base}/changes/${id}/approve`).expect(204);
      return id;
    };
    const save = (value: number, reason?: unknown) => world.agent.put(`${world.base}/contract`).send({ ...CONTRACT, value, ...(reason ? { reason } : {}) });
    return { ...world, read, approved, save };
  }

  it('FR-275: a changed contract value needs a reason; an unchanged one does not', async () => {
    const { save, read } = await setup();
    expect((await save(120_000).expect(422)).body.code).toBe('PROJECT_VALUE_REASON_REQUIRED');
    await save(100_000).expect(204);
    await save(120_000, { type: 'correction', note: '' }).expect(400);
    await save(120_000, { type: 'correction', note: 'كُتبت القيمة خطأً عند الإدخال' }).expect(204);
    expect((await read()).currentValue).toBe(120_000);
  });

  it('FR-275: an item of an approved change request is the reason; it shows executed (who, when), and a value runs once', async () => {
    const { agent, base, read, approved, save } = await setup();
    const id = await approved([item('زيادة قيمة العقد', '120000')]);
    expect((await read()).currentValue).toBe(100_000);
    const found = (await read()).changes.find((c) => c.id === id)!;
    const reason = { type: 'change_item', itemId: found.items[0]!.id, valueIndex: 0 };
    await save(120_000, reason).expect(204);
    const after = (await read()).changes.find((c) => c.id === id)!;
    expect(after.items[0]!.values[0]).toMatchObject({ kind: 'contract_value', newValue: '120000', appliedValue: '120000', partial: false });
    expect(after.items[0]!.values[0]!.executedAt).toBeTruthy();
    expect(after.items[0]!.values[0]!.executedBy?.userId).toBeTruthy();
    expect((await save(130_000, reason).expect(422)).body.code).toBe('PROJECT_VALUE_REASON_INVALID');
    await agent.post(`${base}/changes/${id}/cancel`).expect(422);
  });

  it('FR-275: an item of a request that is not approved, or about another value, cannot be the reason', async () => {
    const { agent, base, read, approved, save } = await setup();
    const sent = (await agent.post(`${base}/changes`).send(change({ items: [item('بند', '120000')], send: true })).expect(201)).body.id as string;
    const sentItem = (await read()).changes.find((c) => c.id === sent)!.items[0]!;
    await save(120_000, { type: 'change_item', itemId: sentItem.id, valueIndex: 0 }).expect(422);
    const other = await approved([item('تاريخ', '2027-01-31', 'contract_end')]);
    const endItem = (await read()).changes.find((c) => c.id === other)!.items[0]!;
    expect((await save(120_000, { type: 'change_item', itemId: endItem.id, valueIndex: 0 }).expect(422)).body.code).toBe('PROJECT_VALUE_REASON_INVALID');
    await save(120_000, { type: 'change_item', itemId: randomUUID(), valueIndex: 0 }).expect(404);
  });

  it('FR-275: a different entered value counts as partly executed; one item may cover several values', async () => {
    const { read, approved, save, agent, base } = await setup();
    const target = (await agent.post(`${base}/targets`).send({ name: 'ورش', kind: 'support', indicator: 'ورش', unit: 'ورشة', targetValue: 12, source: 'works' }).expect(201)).body.id as string;
    const id = await approved([{ title: 'زيادة وتمديد', values: [{ kind: 'contract_value', newValue: '120000' }, { kind: 'target_value', recordId: target, newValue: '16' }] }]);
    const found = (await read()).changes.find((c) => c.id === id)!.items[0]!;
    await save(115_000, { type: 'change_item', itemId: found.id, valueIndex: 0 }).expect(204);
    const done = (await read()).changes.find((c) => c.id === id)!.items[0]!;
    expect(done.values.map((v) => [v.kind, v.partial, !!v.executedAt])).toEqual([['contract_value', true, true], ['target_value', false, false]]);
    await agent.put(`${base}/targets/${target}`).send({ name: 'ورش', kind: 'support', indicator: 'ورش', unit: 'ورشة', targetValue: 16, reason: { type: 'change_item', itemId: found.id, valueIndex: 1 } }).expect(200);
    const both = (await read()).changes.find((c) => c.id === id)!.items[0]!;
    expect(both.values.every((v) => !!v.executedAt)).toBe(true);
    expect(both.values[1]).toMatchObject({ recordName: 'ورش', appliedValue: '16', partial: false });
  });

  it('FR-275: a change request with no executed item is cancelled; the signed addendum is optional and only a mark shows without it', async () => {
    const { agent, base, read, approved, save } = await setup();
    const free = await approved([item('بند', '120000')]);
    await agent.post(`${base}/changes/${free}/cancel`).expect(204);
    expect((await read()).changes.find((c) => c.id === free)!.status).toBe('cancelled');
    await agent.post(`${base}/changes/${free}/cancel`).expect(422);
    const used = await approved([item('بند', '120000')]);
    const reason = { type: 'change_item', itemId: (await read()).changes.find((c) => c.id === used)!.items[0]!.id, valueIndex: 0 };
    expect((await read()).changes.find((c) => c.id === used)).toMatchObject({ noAddendum: false });
    await save(120_000, reason).expect(204);
    expect((await read()).changes.find((c) => c.id === used)).toMatchObject({ noAddendum: true, addendumFileId: null });
    const file = randomUUID();
    await agent.put(`${base}/changes/${used}/addendum`).send({ fileId: file }).expect(204);
    expect((await read()).changes.find((c) => c.id === used)).toMatchObject({ noAddendum: false, addendumFileId: file });
  });

  it('FR-275: an item must name a record of this project, and a request cannot change a value by itself', async () => {
    const { agent, base, read } = await setup();
    const body = (items: unknown[]) => change({ items });
    await agent.post(`${base}/changes`).send(body([{ title: 'بند', values: [{ kind: 'target_value', newValue: '5' }] }])).expect(400);
    await agent.post(`${base}/changes`).send(body([{ title: 'بند', values: [{ kind: 'contract_value', newValue: 'abc' }] }])).expect(400);
    expect((await agent.post(`${base}/changes`).send(body([{ title: 'بند', values: [{ kind: 'target_value', recordId: randomUUID(), newValue: '5' }] }])).expect(422)).body.code).toBe('PROJECT_CHANGE_ITEM_RECORD');
    expect((await read()).currentValue).toBe(100_000);
  });

  it('FR-275, FR-283: the entry corrections of one project are listed read only for its team role; a platform user outside the team gets 403; the old platform route is gone', async () => {
    const { agent, maker, base, save } = await setup();
    await save(120_000, { type: 'correction', note: 'خطأ إدخال القيمة', fileId: null }).expect(204);
    const list = (await agent.get(`${base}/value-corrections`).expect(200)).body as ValueChangeDto[];
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ kind: 'contract_value', before: '100000', after: '120000', reason: 'entry_correction', note: 'خطأ إدخال القيمة', projectName: 'مشروع الأسباب' });
    await agent.post(`${base}/value-corrections`).expect(404);
    await maker.get(`${base}/value-corrections`).expect(403);
    await agent.get(`/api/projects/${randomUUID()}/value-corrections`).expect(404);
    await agent.get('/api/project-value-corrections').expect(404);
    await maker.post(`${base}/changes/${randomUUID()}/cancel`).expect(403);
  });

  it('FR-283: another project\'s corrections never appear in this project\'s list', async () => {
    const { agent, base, save } = await setup();
    await save(130_000, { type: 'correction', note: 'تصحيح أول', fileId: null }).expect(204);
    const other = await projectWorld(t, 'مشروع آخر');
    await other.agent.put(`${other.base}/contract`).send(CONTRACT).expect(204);
    expect(((await other.agent.get(`${other.base}/value-corrections`).expect(200)).body as ValueChangeDto[])).toHaveLength(0);
    expect(((await agent.get(`${base}/value-corrections`).expect(200)).body as ValueChangeDto[])).toHaveLength(1);
  });
});
