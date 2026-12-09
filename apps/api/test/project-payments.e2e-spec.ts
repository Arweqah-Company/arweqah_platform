import type { PlanDto, ProjectPaymentsPageDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { CONTRACT, PLAN } from './helpers/project-contract-fixtures';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const pay = (over: Record<string, unknown> = {}) => ({ name: 'الدفعة الأولى', percent: 40, dueOn: '2099-01-10', deliverableIds: [], ...over });

describe('Project payments (FR-271)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع الدفعات');
    const plan = (await world.agent.put(`${world.base}/plan`).send(PLAN).expect(200)).body as PlanDto;
    await world.agent.put(`${world.base}/contract`).send(CONTRACT).expect(204);
    const read = async () => (await world.agent.get(`${world.base}/payments`).expect(200)).body as ProjectPaymentsPageDto;
    return { ...world, deliverable: plan.rows.find((r) => r.level === 1)!.id, stage: plan.rows[0]!.id, read };
  }

  it('FR-271: saves payments in one go and reads them with amounts, total share and deliverable codes', async () => {
    const { agent, base, deliverable, read } = await setup();
    await agent.put(`${base}/payments`).send({ payments: [pay({ deliverableIds: [deliverable] }), pay({ name: 'الثانية', percent: 60, dueOn: '2099-03-10' })] }).expect(204);
    const page = await read();
    expect(page).toMatchObject({ hasContract: true, contractValue: 100_000, totalPercent: 100 });
    expect(page.payments.map((p) => [p.name, p.percent, p.amount, p.late])).toEqual([['الدفعة الأولى', 40, 40_000, false], ['الثانية', 60, 60_000, false]]);
    expect(page.payments[0]?.deliverables).toEqual([expect.objectContaining({ code: '1.1' })]);
    expect(page.forecast.map((m) => m.month)).toEqual(['2099-01', '2099-02', '2099-03']);
  });

  it('FR-271: a second save keeps listed payments, changes them, adds new ones and deletes the missing', async () => {
    const { agent, base, read } = await setup();
    await agent.put(`${base}/payments`).send({ payments: [pay(), pay({ name: 'ب', percent: 30 })] }).expect(204);
    const [first, second] = (await read()).payments;
    const changed = { payments: [{ ...pay({ name: 'ب معدلة', percent: 55 }), id: second!.id }, pay({ name: 'جديدة', percent: 5 })] };
    await agent.put(`${base}/payments`).send(changed).expect(422);
    await agent.put(`${base}/payments`).send({ ...changed, reason: { type: 'correction', note: 'خطأ في إدخال النسبة' } }).expect(204);
    const after = (await read()).payments;
    expect(after.map((p) => [p.name, p.percent])).toEqual([['ب معدلة', 55], ['جديدة', 5]]);
    expect(after[0]?.id).toBe(second!.id);
    expect(after.some((p) => p.id === first!.id)).toBe(false);
  });

  it('FR-271: a payment past its date is late, and the forecast moves it two months on', async () => {
    const { agent, base, read } = await setup();
    await agent.put(`${base}/payments`).send({ payments: [pay({ dueOn: '2026-11-10', percent: 100 })] }).expect(204);
    const page = await read();
    expect(page.payments[0]?.late).toBe(true);
    expect(page.forecast.find((m) => m.month === '2026-11')).toMatchObject({ planned: 100_000, expected: 0 });
    expect(page.forecast.find((m) => m.month === '2027-01')).toMatchObject({ planned: 0, expected: 100_000 });
  });

  it('FR-271: validates the list: name, share between 0 and 100, date, strict fields, deliverables of the plan, payments of this project', async () => {
    const { agent, base, stage } = await setup();
    await agent.put(`${base}/payments`).send({ payments: [pay({ name: '' })] }).expect(400);
    await agent.put(`${base}/payments`).send({ payments: [pay({ percent: 0 })] }).expect(400);
    await agent.put(`${base}/payments`).send({ payments: [pay({ percent: 101 })] }).expect(400);
    await agent.put(`${base}/payments`).send({ payments: [pay({ dueOn: 'x' })] }).expect(400);
    await agent.put(`${base}/payments`).send({ payments: [pay({ extra: 1 })] }).expect(400);
    await agent.put(`${base}/payments`).send({ payments: [pay({ deliverableIds: [stage] })] }).expect(422);
    await agent.put(`${base}/payments`).send({ payments: [{ ...pay(), id: UNKNOWN }] }).expect(422);
  });

  it('FR-271: someone who is not on the team gets 403, an unknown project 404', async () => {
    const { maker, base } = await setup();
    await maker.get(`${base}/payments`).expect(403);
    await maker.put(`${base}/payments`).send({ payments: [pay()] }).expect(403);
    await maker.get(`/api/projects/${UNKNOWN}/payments`).expect(404);
  });
});
