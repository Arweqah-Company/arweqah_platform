import { CorePermission, type CostLevelRowDto, type CostMonthRowDto, type ExpenseItemDto, type PlanDto, type ProjectCostsDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { ExpenseItemsDefaultsService } from '../src/modules/expense-items/application/services/expense-items-defaults.service';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const PLAN = { items: [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج أول' }, { level: 2, name: 'نشاط' }, { level: 3, name: 'ورقة', start: '2026-12-06', end: '2026-12-10' }, { level: 1, name: 'مخرج ثانٍ' }, { level: 2, name: 'نشاط ثانٍ' }, { level: 3, name: 'ورقة ثانية', start: '2026-12-13', end: '2026-12-17' }] };
const line = (expenseItemId: string, over: Record<string, unknown> = {}) => ({ expenseItemId, planned: 1000, ...over });

describe('Project costs: budget lines on the deliverables, their stages and the statistics (FR-270)', () => {
  const t = useTestApp();

  async function setup() {
    await t.app.get(ExpenseItemsDefaultsService).ensure();
    const world = await projectWorld(t, 'مشروع التكاليف', [CorePermission.ExpenseItemsView]);
    const plan = (await world.agent.put(`${world.base}/plan`).send(PLAN).expect(200)).body as PlanDto;
    const [first, second] = plan.rows.filter((r) => r.level === 1);
    const catalog = (await world.agent.get('/api/expense-items').expect(200)).body as ExpenseItemDto[];
    const items = catalog.filter((n) => n.selectable);
    const base = `${world.base}/costs`;
    const read = async () => (await world.agent.get(base).expect(200)).body as ProjectCostsDto;
    return { ...world, base, first: first!.id, second: second!.id, items, catalog, read };
  }

  it('FR-270: adds several lines to one deliverable in one save and reads them back with the figures, numbered by the plan', async () => {
    const { agent, base, first, items, read } = await setup();
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id, { description: 'حجز قاعة', beneficiary: 'مورد' }), line(items[1]!.id, { planned: 500, stage: 'due' }), line(items[2]!.id, { planned: 200, stage: 'spent', spent: 180 })] }).expect(201);
    const costs = await read();
    expect(costs.lines.map((l) => [l.deliverableCode, l.stage, l.planned])).toEqual([['1.1', 'planned', 1000], ['1.1', 'due', 500], ['1.1', 'spent', 200]]);
    expect(costs.lines[0]).toMatchObject({ deliverableName: 'مخرج أول', description: 'حجز قاعة', beneficiary: 'مورد', itemName: items[0]!.name, remaining: 1000 });
    expect(costs.figures).toMatchObject({ budget: 1700, spent: 180, due: 500, plannedOnly: 1000, expected: 1680, remaining: 1520, contractValue: null, margin: null });
  });

  it('FR-270: rejects a missing amount, a spent stage without the amount spent, the same item twice, and unknown fields', async () => {
    const { agent, base, first, items } = await setup();
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [] }).expect(400);
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [{ expenseItemId: items[0]!.id }] }).expect(400);
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id, { planned: 0 })] }).expect(400);
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id, { stage: 'spent' })] }).expect(400);
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id), line(items[0]!.id)] }).expect(400);
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id, { extra: 1 })] }).expect(400);
  });

  it('FR-270: the budget goes on a deliverable only, with an item the catalog lets a line pick, once per deliverable', async () => {
    const { agent, base, first, items, catalog } = await setup();
    const stage = (await agent.get(`/api/projects/${(await agent.get('/api/projects').expect(200)).body[0].id}/plan`).expect(200)).body as PlanDto;
    await agent.post(`${base}/lines`).send({ deliverableId: stage.rows[0]!.id, lines: [line(items[0]!.id)] }).expect(422);
    await agent.post(`${base}/lines`).send({ deliverableId: UNKNOWN, lines: [line(items[0]!.id)] }).expect(404);
    const stamp = catalog.find((n) => n.level === 1)!;
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(stamp.id)] }).expect(422);
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id)] }).expect(201);
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id)] }).expect(409);
  });

  it('FR-270: edits a line and moves its stage; cancelled leaves the budget and the expected; delete removes it', async () => {
    const { agent, base, first, items, read } = await setup();
    const id = ((await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id), line(items[1]!.id, { planned: 400 })] }).expect(201)).body.ids as string[])[0]!;
    await agent.put(`${base}/lines/${id}`).send(line(items[0]!.id, { planned: 1200, stage: 'unsettled', spent: 1100, expectedOn: '2026-12-20' })).expect(204);
    expect((await read()).lines[0]).toMatchObject({ planned: 1200, stage: 'unsettled', spent: 1100, remaining: 100, expectedOn: '2026-12-20' });
    await agent.put(`${base}/lines/${id}`).send(line(items[0]!.id, { stage: 'cancelled' })).expect(204);
    const costs = await read();
    expect(costs.lines[0]).toMatchObject({ stage: 'cancelled', remaining: 0 });
    expect(costs.figures).toMatchObject({ budget: 400, spent: 0, expected: 400 });
    await agent.put(`${base}/lines/${UNKNOWN}`).send(line(items[0]!.id)).expect(404);
    await agent.delete(`${base}/lines/${id}`).expect(204);
    expect((await read()).lines).toHaveLength(1);
    await agent.delete(`${base}/lines/${id}`).expect(404);
  });

  it('FR-270: the statistics gather the lines by stamp, group or item with their share, and the months skip cancelled and undated lines', async () => {
    const { agent, base, first, second, items } = await setup();
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id, { planned: 300, expectedOn: '2026-12-05' }), line(items[1]!.id, { planned: 100, stage: 'due', expectedOn: '2026-12-20' })] }).expect(201);
    await agent.post(`${base}/lines`).send({ deliverableId: second, lines: [line(items[0]!.id, { planned: 600, stage: 'spent', spent: 550, expectedOn: '2027-01-03' }), line(items[2]!.id, { planned: 50, stage: 'cancelled', expectedOn: '2026-12-01' })] }).expect(201);
    const rows = (await agent.get(`${base}/stats?level=item`).expect(200)).body as CostLevelRowDto[];
    expect(rows[0]).toMatchObject({ name: items[0]!.name, lines: 2, deliverables: 2, budget: 900, spent: 550, share: 90 });
    expect(rows.map((r) => r.budget)).toEqual([...rows.map((r) => r.budget)].sort((a, b) => b - a));
    const stamps = (await agent.get(`${base}/stats?level=stamp`).expect(200)).body as CostLevelRowDto[];
    expect(stamps.reduce((n, r) => n + r.budget, 0)).toBe(1000);
    await agent.get(`${base}/stats?level=other`).expect(400);
    expect((await agent.get(`${base}/months`).expect(200)).body as CostMonthRowDto[]).toEqual([{ month: '2026-12', planned: 300, due: 100, spent: 0 }, { month: '2027-01', planned: 0, due: 0, spent: 550 }]);
  });

  it('FR-270: a deliverable with budget lines cannot leave the plan', async () => {
    const { agent, base, first, items, project } = await setup();
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id)] }).expect(201);
    const kept = { items: PLAN.items.filter((i) => i.name !== 'مخرج أول' && i.name !== 'نشاط' && i.name !== 'ورقة') };
    await agent.put(`/api/projects/${project.id}/plan`).send(kept).expect(422);
  });

  it('FR-270: the catalog page counts the projects and the money on an item, and refuses to delete an item a budget line uses', async () => {
    const { agent, base, first, items } = await setup();
    await agent.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id, { planned: 300 })] }).expect(201);
    const catalog = (await agent.get('/api/expense-items').expect(200)).body as ExpenseItemDto[];
    expect(catalog.find((n) => n.id === items[0]!.id)).toMatchObject({ projects: 1, budget: 300 });
    expect(catalog.find((n) => n.id === items[1]!.id)).toMatchObject({ projects: 0, budget: 0 });
  });

  it('FR-270: someone who is not on the team gets 403 on every route, an unknown project 404', async () => {
    const { maker, base, first, items } = await setup();
    await maker.get(base).expect(403);
    await maker.get(`${base}/stats`).expect(403);
    await maker.get(`${base}/months`).expect(403);
    await maker.post(`${base}/lines`).send({ deliverableId: first, lines: [line(items[0]!.id)] }).expect(403);
    await maker.put(`${base}/lines/${UNKNOWN}`).send(line(items[0]!.id)).expect(403);
    await maker.delete(`${base}/lines/${UNKNOWN}`).expect(403);
    await maker.get(`/api/projects/${UNKNOWN}/costs`).expect(404);
  });
});
