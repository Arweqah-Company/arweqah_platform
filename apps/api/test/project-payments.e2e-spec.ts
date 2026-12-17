import type { AppendPaymentsResultDto, PlanDto, ProjectPaymentsPageDto, ProjectTeamDto } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { CONTRACT, PLAN } from './helpers/project-contract-fixtures';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const pay = (over: Record<string, unknown> = {}) => ({ name: 'الدفعة الأولى', amount: 40_000, dueOn: '2099-01-10', deliverableIds: [], ...over });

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
    await agent.put(`${base}/payments`).send({ payments: [pay({ deliverableIds: [deliverable] }), pay({ name: 'الثانية', amount: 60_000, dueOn: '2099-03-10' })] }).expect(204);
    const page = await read();
    expect(page).toMatchObject({ hasContract: true, contractValue: 100_000, totalPercent: 100 });
    expect(page.payments.map((p) => [p.name, p.percent, p.amount, p.late])).toEqual([['الدفعة الأولى', 40, 40_000, false], ['الثانية', 60, 60_000, false]]);
    expect(page.payments[0]?.deliverables).toEqual([expect.objectContaining({ code: '1.1' })]);
    expect(page.forecast.map((m) => m.month)).toEqual(['2099-01', '2099-02', '2099-03']);
  });

  it('FR-271: a second save keeps listed payments, changes them, adds new ones and deletes the missing', async () => {
    const { agent, base, read } = await setup();
    await agent.put(`${base}/payments`).send({ payments: [pay(), pay({ name: 'ب', amount: 30_000 })] }).expect(204);
    const [first, second] = (await read()).payments;
    const changed = { payments: [{ ...pay({ name: 'ب معدلة', amount: 55_000 }), id: second!.id }, pay({ name: 'جديدة', amount: 5_000 })] };
    await agent.put(`${base}/payments`).send(changed).expect(422);
    await agent.put(`${base}/payments`).send({ ...changed, reason: { type: 'correction', note: 'خطأ في إدخال النسبة' } }).expect(204);
    const after = (await read()).payments;
    expect(after.map((p) => [p.name, p.percent])).toEqual([['ب معدلة', 55], ['جديدة', 5]]);
    expect(after[0]?.id).toBe(second!.id);
    expect(after.some((p) => p.id === first!.id)).toBe(false);
  });

  it('FR-271: a payment past its date is late, and the forecast moves it two months on', async () => {
    const { agent, base, read } = await setup();
    await agent.put(`${base}/payments`).send({ payments: [pay({ dueOn: '2026-11-10', amount: 100_000 })] }).expect(204);
    const page = await read();
    expect(page.payments[0]?.late).toBe(true);
    expect(page.forecast.find((m) => m.month === '2026-11')).toMatchObject({ planned: 100_000, expected: 0 });
    expect(page.forecast.find((m) => m.month === '2027-01')).toMatchObject({ planned: 0, expected: 100_000 });
  });

  it('FR-271: validates the list: name, amount above 0 with two decimals, date, strict fields, deliverables of the plan, payments of this project', async () => {
    const { agent, base, stage } = await setup();
    await agent.put(`${base}/payments`).send({ payments: [pay({ name: '' })] }).expect(400);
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

  it('FR-287: payments of 33,333.33 + 33,333.33 + 33,333.34 on a 100,000 contract add up to 100% exactly', async () => {
    const { agent, base, read } = await setup();
    const payments = [33_333.33, 33_333.33, 33_333.34].map((amount, i) => pay({ name: `دفعة ${i + 1}`, amount }));
    await agent.put(`${base}/payments`).send({ payments }).expect(204);
    const page = await read();
    expect(page).toMatchObject({ contractValue: 100_000, totalAmount: 100_000, totalPercent: 100 });
    expect(page.payments.map((p) => p.amount)).toEqual([33_333.33, 33_333.33, 33_333.34]);
  });

  it('FR-287: a total above the contract value is refused, and a save with no contract is refused', async () => {
    const { agent, base, read } = await setup();
    const over = await agent.put(`${base}/payments`).send({ payments: [pay({ amount: 60_000 }), pay({ name: 'ب', amount: 40_000.01 })] });
    expect(over.status).toBe(422);
    expect(over.body.code).toBe('PROJECT_PAYMENTS_EXCEED_CONTRACT');
    expect((await read()).payments).toEqual([]);
    const bare = await projectWorld(t, 'مشروع بلا عقد');
    const none = await bare.agent.put(`${bare.base}/payments`).send({ payments: [pay()] });
    expect(none.status).toBe(422);
    expect(none.body.code).toBe('PROJECT_PAYMENTS_NEED_CONTRACT');
  });

  it('FR-287: payments saved by percent before the change (amount null in the database) still show amount = percent x contract value', async () => {
    const { agent, base, project, read } = await setup();
    await agent.put(`${base}/payments`).send({ payments: [pay(), pay({ name: 'ب', amount: 60_000 })] }).expect(204);
    await t.app.get(DataSource).query('UPDATE project_payments SET amount = NULL WHERE project_id = $1', [project.id]);
    const page = await read();
    expect(page.payments.map((p) => [p.percent, p.amount])).toEqual([[40, 40_000], [60, 60_000]]);
    expect(page).toMatchObject({ totalAmount: 100_000, totalPercent: 100 });
  });

  it('FR-287: validates the amount (0, negative, three decimals) and refuses the old percent field', async () => {
    const { agent, base } = await setup();
    for (const amount of [0, -5, 10.123]) await agent.put(`${base}/payments`).send({ payments: [pay({ amount })] }).expect(400);
    await agent.put(`${base}/payments`).send({ payments: [{ name: 'قديم', percent: 40, dueOn: null, deliverableIds: [] }] }).expect(400);
    await agent.put(`${base}/payments`).send({ payments: [pay({ percent: 40 })] }).expect(400);
  });

  async function viewerOf(world: Awaited<ReturnType<typeof setup>>) {
    const roles = ((await world.agent.get(`${world.base}/members`)).body as ProjectTeamDto).roles;
    const viewer = await t.factories.user();
    await world.agent.post(`${world.base}/members`).send({ userId: viewer.id, roleId: (roles.find((r) => r.name === 'مشاهد') ?? roles[5]!).id, startsOn: '2026-12-01' }).expect(201);
    return t.factories.signIn(viewer);
  }

  it('FR-287: a member without pays_edit gets 403 on the save', async () => {
    const world = await setup();
    const viewer = await viewerOf(world);
    await viewer.get(`${world.base}/payments`).expect(200);
    await viewer.put(`${world.base}/payments`).send({ payments: [pay()] }).expect(403);
  });

  it('FR-286: import appends after the existing payments, refuses the rows that exceed the contract value or name an unknown deliverable and adds the others', async () => {
    const { agent, base, deliverable, read } = await setup();
    await agent.put(`${base}/payments`).send({ payments: [pay()] }).expect(204);
    const rows = [pay({ name: 'ج', amount: 30_000, deliverableIds: [deliverable] }), pay({ name: 'كبيرة', amount: 40_000 }), pay({ name: 'مجهولة', amount: 1_000, deliverableIds: [UNKNOWN] }), pay({ name: 'د', amount: 30_000, dueOn: null })];
    const res = (await agent.post(`${base}/payments/import`).send({ payments: rows }).expect(201)).body as AppendPaymentsResultDto;
    expect(res).toEqual({ added: 2, refused: [{ index: 1, reason: 'exceeds_contract' }, { index: 2, reason: 'unknown_deliverable' }] });
    const page = await read();
    expect(page.payments.map((p) => [p.name, p.amount])).toEqual([['الدفعة الأولى', 40_000], ['ج', 30_000], ['د', 30_000]]);
    expect(page.totalAmount).toBe(100_000);
  });

  it('FR-286: nothing is added when every row is refused', async () => {
    const { agent, base, read } = await setup();
    await agent.put(`${base}/payments`).send({ payments: [pay({ amount: 90_000 })] }).expect(204);
    const res = (await agent.post(`${base}/payments/import`).send({ payments: [pay({ amount: 20_000 })] }).expect(201)).body as AppendPaymentsResultDto;
    expect(res).toEqual({ added: 0, refused: [{ index: 0, reason: 'exceeds_contract' }] });
    expect((await read()).payments).toHaveLength(1);
    await agent.post(`${base}/payments/import`).send({ payments: [] }).expect(400);
  });

  it('FR-286: import is 403 without payments.import_payments', async () => {
    const world = await setup();
    const viewer = await viewerOf(world);
    await viewer.post(`${world.base}/payments/import`).send({ payments: [pay()] }).expect(403);
  });

  it('FR-286: import on an unknown project is 404 and from outside the team 403', async () => {
    const { maker, base } = await setup();
    await maker.post(`${base}/payments/import`).send({ payments: [pay()] }).expect(403);
    await maker.post(`/api/projects/${UNKNOWN}/payments/import`).send({ payments: [pay()] }).expect(404);
  });
});
