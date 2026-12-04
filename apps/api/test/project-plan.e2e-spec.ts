import type { PlanDto, SavePlanInput } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const UNKNOWN = '00000000-0000-4000-8000-000000000999';
const row = (level: number, name: string, extra: Record<string, unknown> = {}) => ({ level, name, ...extra });
const leaf = (level: number, name: string, dates: [start: string, end: string], extra: Record<string, unknown> = {}) => row(level, name, { start: dates[0], end: dates[1], ...extra });
const PLAN: SavePlanInput = {
  items: [
    row(0, 'المرحلة الأولى: التأسيس'),
    row(1, 'دليل تأسيس وحدات المشاركة'),
    row(2, 'صياغة الدليل'),
    leaf(3, 'جمع المتطلبات', ['2026-11-24', '2026-11-30'], { progress: 100 }),
    leaf(3, 'كتابة المسودة', ['2026-12-01', '2026-12-10'], { progress: 40 }),
    row(2, 'المراجعة والاعتماد'),
    leaf(3, 'اعتماد الجهة المالكة', ['2026-12-15', '2026-12-22'], { milestone: true }),
  ],
} as unknown as SavePlanInput;

describe('Project plan: the tree, the totals and the progress (FR-266)', () => {
  const t = useTestApp();
  const world = () => projectWorld(t, 'مشروع الخطة');

  it('FR-266: saves a plan and reads it back numbered (1, 1.1, 1.1.1…), with a parent\'s dates and progress taken from its leaves', async () => {
    const { agent, base } = await world();
    expect((await agent.get(`${base}/plan`).expect(200)).body).toMatchObject({ lastLevel: 3, rows: [] });
    const saved = (await agent.put(`${base}/plan`).send(PLAN).expect(200)).body as PlanDto;
    expect(saved.rows.map((r) => r.wbs)).toEqual(['1', '1.1', '1.1.1', '1.1.1.1', '1.1.1.2', '1.1.2', '1.1.2.1']);
    const stage = saved.rows[0]!;
    expect(stage).toMatchObject({ leaf: false, start: '2026-11-24', end: '2026-12-22', days: 29, assignee: null });
    expect(stage.progress).toBeCloseTo((7 * 100 + 10 * 40) / (7 + 10 + 8), 1);
    expect(saved.rows[3]).toMatchObject({ leaf: true, status: 'done', days: 7 });
    expect(saved.rows[6]).toMatchObject({ milestone: true, progress: 0 });
  });

  it('FR-266: a second save keeps the ids of the rows that were sent back and removes the rows left out', async () => {
    const { agent, base } = await world();
    const first = (await agent.put(`${base}/plan`).send(PLAN).expect(200)).body as PlanDto;
    const keep = first.rows.slice(0, 4).map((r) => ({ id: r.id, level: r.level, name: r.name, start: r.start && r.leaf ? r.start : undefined, end: r.end && r.leaf ? r.end : undefined, progress: Math.round(r.progress) }));
    const second = (await agent.put(`${base}/plan`).send({ items: keep }).expect(200)).body as PlanDto;
    expect(second.rows.map((r) => r.id)).toEqual(first.rows.slice(0, 4).map((r) => r.id));
    expect((await agent.put(`${base}/plan`).send({ items: [] }).expect(200)).body.rows).toEqual([]);
  });

  it('FR-266: refuses a bad structure or dates with the row number (422), and an unknown field (400)', async () => {
    const { agent, base } = await world();
    const put = (items: unknown[]) => agent.put(`${base}/plan`).send({ items });
    expect((await put([row(1, 'ليس مرحلة')]).expect(422)).body).toMatchObject({ code: 'PLAN_FIRST_LEVEL', details: { row: 1 } });
    expect((await put([row(0, 'أ'), row(2, 'قفز')]).expect(422)).body.code).toBe('PLAN_LEVEL_SKIP');
    expect((await put([row(0, 'أ'), row(1, 'ب')]).expect(422)).body.code).toBe('PLAN_DATES_REQUIRED');
    expect((await put([row(0, 'أ'), leaf(1, 'ب', ['2026-12-05', '2026-12-01'])]).expect(422)).body.code).toBe('PLAN_DATES_ORDER');
    await put([row(0, '')]).expect(400);
    await put([{ ...row(0, 'أ'), extra: 1 }]).expect(400);
    await put([leaf(0, 'أ', ['2026/12/01', '2026-12-05'])]).expect(400);
  });

  it('FR-266: the last level of the project is enforced: with «general activity» a fourth level is refused (422)', async () => {
    const { agent, base } = await world();
    await agent.put(`${base}/settings`).send({ planLastLevel: 2, hiddenSections: [] }).expect(204);
    expect((await agent.put(`${base}/plan`).send(PLAN).expect(422)).body.code).toBe('PLAN_LEVEL_TOO_DEEP');
    await agent.put(`${base}/plan`).send({ items: [row(0, 'أ'), row(1, 'ب'), leaf(2, 'ج', ['2026-12-01', '2026-12-05'])] }).expect(200);
  });

  it('FR-266: the person in charge must be on the team (422), and shows by name', async () => {
    const { agent, base, manager } = await world();
    const stranger = await t.factories.user();
    const body = (who: string) => ({ items: [row(0, 'أ'), leaf(1, 'ب', ['2026-12-01', '2026-12-05'], { assigneeUserId: who })] });
    expect((await agent.put(`${base}/plan`).send(body(stranger.id)).expect(422)).body.code).toBe('PROJECT_PLAN_ASSIGNEE_NOT_MEMBER');
    const saved = (await agent.put(`${base}/plan`).send(body(manager.id)).expect(200)).body as PlanDto;
    expect(saved.rows[1]?.assignee?.userId).toBe(manager.id);
    expect(saved.rows[0]?.assignee).toBeNull();
  });

  it('FR-266: updates the progress of a leaf with its own key, writes the old and new value to the log, and refuses a parent (422), a value out of range (400) and an unknown item (404)', async () => {
    const { project, agent, base } = await world();
    const saved = (await agent.put(`${base}/plan`).send(PLAN).expect(200)).body as PlanDto;
    const [parent, , , , draft] = [saved.rows[0]!, saved.rows[1]!, saved.rows[2]!, saved.rows[3]!, saved.rows[4]!];
    const after = (await agent.put(`${base}/plan/items/${draft.id}/progress`).send({ progress: 75 }).expect(200)).body as PlanDto;
    expect(after.rows[4]?.progress).toBe(75);
    expect((await agent.put(`${base}/plan/items/${parent.id}/progress`).send({ progress: 10 }).expect(422)).body.code).toBe('PROJECT_PLAN_ITEM_NOT_LEAF');
    await agent.put(`${base}/plan/items/${draft.id}/progress`).send({ progress: 101 }).expect(400);
    await agent.put(`${base}/plan/items/${UNKNOWN}/progress`).send({ progress: 5 }).expect(404);
    const log = (await agent.get(`/api/projects/${project.id}/activity`).expect(200)).body as { action: string; params: Record<string, string> }[];
    expect(log.find((l) => l.action === 'plan_progress_updated')?.params).toMatchObject({ name: 'كتابة المسودة', from: '40', to: '75' });
  });

  it('FR-266: saves one draft without changing the published plan, reads it back with who saved it, and publishing deletes it', async () => {
    const { agent, base } = await world();
    expect((await agent.get(`${base}/plan/draft`).expect(200)).text).toBe('');
    await agent.put(`${base}/plan`).send(PLAN).expect(200);
    const half = { items: [row(0, 'مسودة غير مكتملة'), row(1, 'بلا تواريخ')] };
    const saved = (await agent.put(`${base}/plan/draft`).send(half).expect(200)).body as { items: unknown[]; savedByNameAr: string | null };
    expect(saved.items).toHaveLength(2);
    expect(saved.savedByNameAr).not.toBeNull();
    expect(((await agent.get(`${base}/plan`)).body as PlanDto).rows).toHaveLength(7);
    await agent.put(`${base}/plan/draft`).send({ items: [row(0, 'الثانية')] }).expect(200);
    expect(((await agent.get(`${base}/plan/draft`)).body as { items: unknown[] }).items).toHaveLength(1);
    await agent.put(`${base}/plan/draft`).send({ items: [{ ...row(0, 'x'), extra: 1 }] }).expect(400);
    await agent.put(`${base}/plan`).send(PLAN).expect(200);
    expect((await agent.get(`${base}/plan/draft`).expect(200)).text).toBe('');
    await agent.put(`${base}/plan/draft`).send(half).expect(200);
    await agent.delete(`${base}/plan/draft`).expect(204);
    expect((await agent.get(`${base}/plan/draft`).expect(200)).text).toBe('');
  });

  it('FR-266: someone who is not on the team gets 403 on every plan route; an unknown project is 404', async () => {
    const { maker, base, agent } = await world();
    await maker.get(`${base}/plan`).expect(403);
    await maker.put(`${base}/plan`).send({ items: [] }).expect(403);
    await maker.get(`${base}/plan/draft`).expect(403);
    await maker.put(`${base}/plan/draft`).send({ items: [] }).expect(403);
    await maker.delete(`${base}/plan/draft`).expect(403);
    await maker.put(`${base}/plan/items/${UNKNOWN}/progress`).send({ progress: 5 }).expect(403);
    await agent.get(`/api/projects/${UNKNOWN}/plan`).expect(404);
  });
});
