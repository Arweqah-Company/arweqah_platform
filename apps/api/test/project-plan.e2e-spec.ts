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
    expect(stage).toMatchObject({ leaf: false, start: '2026-11-24', end: '2026-12-22', days: 21, assignee: null });
    // Durations count the working days (Sunday to Thursday): 5, 8 and 6 days.
    expect(stage.progress).toBeCloseTo((5 * 100 + 8 * 40) / (5 + 8 + 6), 1);
    expect(saved.rows[3]).toMatchObject({ leaf: true, status: 'done', days: 5 });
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

  it('FR-266: saves dependencies by ref, reads them back with the predecessor WBS and a conflict flag, keeps them after a re-save by id, and stores the date mode', async () => {
    const { agent, base } = await world();
    const items = [
      row(0, 'م'),
      leaf(1, 'أ', ['2026-12-01', '2026-12-05'], { ref: 'a' }),
      leaf(1, 'ب', ['2026-12-03', '2026-12-06'], { ref: 'b', dependencies: [{ pred: 'a', type: 'FS', lag: 2 }] }),
    ];
    const saved = (await agent.put(`${base}/plan`).send({ items, dateMode: 'auto' }).expect(200)).body as PlanDto;
    expect(saved.dateMode).toBe('auto');
    expect(saved.rows[2]).toMatchObject({ conflict: true, dependencies: [{ predecessorId: saved.rows[1]!.id, predecessorWbs: '1.1', type: 'FS', lag: 2 }] });
    expect(saved.rows[1]).toMatchObject({ conflict: false, dependencies: [] });
    const again = (await agent.put(`${base}/plan`).send({ items: saved.rows.map((r) => ({ id: r.id, level: r.level, name: r.name, start: r.leaf ? r.start : undefined, end: r.leaf ? r.end : undefined, dependencies: r.dependencies.map((d) => ({ pred: d.predecessorId, type: d.type, lag: d.lag })) })) }).expect(200)).body as PlanDto;
    expect(again.dateMode).toBe('manual');
    expect(again.rows[2]!.dependencies).toHaveLength(1);
    const gone = (await agent.put(`${base}/plan`).send({ items: [items[0], items[1]] }).expect(200)).body as PlanDto;
    expect(gone.rows.every((r) => r.dependencies.length === 0)).toBe(true);
  });

  it('FR-266: refuses a dependency on itself, a repeated one, an unknown or parent predecessor and a circle (422 with the row)', async () => {
    const { agent, base } = await world();
    const dep = (pred: string) => ({ pred, type: 'FS', lag: 0 });
    const put = (items: unknown[]) => agent.put(`${base}/plan`).send({ items });
    const a = leaf(1, 'أ', ['2026-12-01', '2026-12-05'], { ref: 'a' });
    expect((await put([row(0, 'م'), { ...a, dependencies: [dep('a')] }]).expect(422)).body).toMatchObject({ code: 'PLAN_DEP_SELF', details: { row: 2 } });
    expect((await put([row(0, 'م'), a, { ...leaf(1, 'ب', ['2026-12-06', '2026-12-07']), dependencies: [dep('a'), dep('a')] }]).expect(422)).body.code).toBe('PLAN_DEP_DUPLICATE');
    expect((await put([row(0, 'م'), { ...a, dependencies: [dep('nope')] }]).expect(422)).body.code).toBe('PLAN_DEP_UNKNOWN');
    expect((await put([row(0, 'م', { ref: 'p' }), { ...leaf(1, 'ب', ['2026-12-06', '2026-12-07']), dependencies: [dep('p')] }]).expect(422)).body.code).toBe('PLAN_DEP_NOT_LEAF');
    expect((await put([row(0, 'م'), { ...a, dependencies: [dep('b')] }, { ...leaf(1, 'ب', ['2026-12-06', '2026-12-07'], { ref: 'b' }), dependencies: [dep('a')] }]).expect(422)).body.code).toBe('PLAN_DEP_CYCLE');
    await put([row(0, 'م'), { ...a, dependencies: [{ pred: 'x', type: 'XX', lag: 0 }] }]).expect(400);
  });

  it('FR-266: the baseline cycle: set copies the dates, deviation shows against it, send locks dates and structure (PLN-10) but not progress, approve, and reopen needs a reason', async () => {
    const { agent, base } = await world();
    const saved = (await agent.put(`${base}/plan`).send(PLAN).expect(200)).body as PlanDto;
    expect(saved.baselineState).toBe('none');
    const baselined = (await agent.post(`${base}/plan/baseline`).send({ action: 'set' }).expect(200)).body as PlanDto;
    expect(baselined.baselineState).toBe('proposed');
    expect(baselined.rows[3]).toMatchObject({ baselineStart: '2026-11-24', baselineEnd: '2026-11-30', deviation: 0 });
    const moved = baselined.rows.map((r) => ({ id: r.id, level: r.level, name: r.name, start: r.leaf ? (r.name === 'كتابة المسودة' ? '2026-12-03' : r.start) : undefined, end: r.leaf ? (r.name === 'كتابة المسودة' ? '2026-12-14' : r.end) : undefined, progress: Math.round(r.progress) }));
    const later = (await agent.put(`${base}/plan`).send({ items: moved }).expect(200)).body as PlanDto;
    expect(later.rows[4]).toMatchObject({ deviation: 2, baselineEnd: '2026-12-10' });
    await agent.post(`${base}/plan/baseline`).send({ action: 'approve' }).expect(422);
    expect((await agent.post(`${base}/plan/baseline`).send({ action: 'submit' }).expect(200)).body.baselineState).toBe('submitted');
    const again = later.rows.map((r) => ({ id: r.id, level: r.level, name: r.name, start: r.leaf ? r.start : undefined, end: r.leaf ? r.end : undefined, progress: Math.round(r.progress) }));
    const shifted = again.map((r) => (r.name === 'كتابة المسودة' ? { ...r, end: '2026-12-20' } : r));
    expect((await agent.put(`${base}/plan`).send({ items: shifted }).expect(422)).body.code).toBe('PLN-10');
    expect((await agent.put(`${base}/plan`).send({ items: again.slice(0, 4) }).expect(422)).body.code).toBe('PLN-10');
    await agent.put(`${base}/plan`).send({ items: again.map((r) => (r.name === 'كتابة المسودة' ? { ...r, progress: 90, actualStart: '2026-12-03' } : r)) }).expect(200);
    const approved = (await agent.post(`${base}/plan/baseline`).send({ action: 'approve' }).expect(200)).body as PlanDto;
    expect(approved).toMatchObject({ baselineState: 'approved', baselineReason: null });
    expect(approved.baselineAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await agent.post(`${base}/plan/baseline`).send({ action: 'reopen' }).expect(422);
    await agent.post(`${base}/plan/baseline`).send({ action: 'reopen', reason: 'ab' }).expect(400);
    expect((await agent.post(`${base}/plan/baseline`).send({ action: 'reopen', reason: 'تغيّر نطاق العمل' }).expect(200)).body).toMatchObject({ baselineState: 'open', baselineReason: 'تغيّر نطاق العمل', baselineAt: null });
    await agent.post(`${base}/plan/baseline`).send({ action: 'submit' }).expect(422); // an open cycle saves a new baseline first
    expect((await agent.post(`${base}/plan/baseline`).send({ action: 'set' }).expect(200)).body).toMatchObject({ baselineState: 'proposed', baselineReason: null });
    await agent.put(`${base}/plan`).send({ items: shifted }).expect(200);
    await agent.post(`${base}/plan/baseline`).send({ action: 'nope' }).expect(400);
  });

  it('FR-266: actual dates, «not earlier than» and the binding date are kept on a leaf and flag a conflict when the plan breaks them; the data date is kept', async () => {
    const { agent, base } = await world();
    const items = [row(0, 'م'), leaf(1, 'أ', ['2026-12-01', '2026-12-05'], { noEarlierThan: '2026-12-03', bindingDate: '2026-12-04', actualStart: '2026-12-01' }), leaf(1, 'ب', ['2026-12-06', '2026-12-08'], { noEarlierThan: '2026-12-06', bindingDate: '2026-12-09' })];
    const saved = (await agent.put(`${base}/plan`).send({ items, dataDate: '2026-12-02' }).expect(200)).body as PlanDto;
    expect(saved.dataDate).toBe('2026-12-02');
    expect(saved.rows[1]).toMatchObject({ actualStart: '2026-12-01', noEarlierThan: '2026-12-03', bindingDate: '2026-12-04', conflict: true });
    expect(saved.rows[2]).toMatchObject({ conflict: false });
    expect(saved.rows[0]).toMatchObject({ noEarlierThan: null, actualStart: null });
  });

  it('FR-266: a free note is kept on any row (parent or leaf), read back, empty by default, and over 300 characters is refused (400)', async () => {
    const { agent, base } = await world();
    const items = [{ ...row(0, 'م'), note: 'ملاحظة المرحلة' }, { ...leaf(1, 'أ', ['2026-12-01', '2026-12-05']), note: 'ملاحظة النشاط' }, leaf(1, 'ب', ['2026-12-06', '2026-12-08'])];
    const saved = (await agent.put(`${base}/plan`).send({ items }).expect(200)).body as PlanDto;
    expect(saved.rows.map((r) => r.note)).toEqual(['ملاحظة المرحلة', 'ملاحظة النشاط', '']);
    await agent.put(`${base}/plan`).send({ items: [{ ...row(0, 'م'), note: 'x'.repeat(301) }] }).expect(400);
  });

  it('FR-266: a row colour (any level) and the names a project gives its colours are kept and read back; an unknown colour or an over-long name is refused (400)', async () => {
    const { agent, base } = await world();
    const items = [{ ...row(0, 'م'), tone: 'c1' }, { ...leaf(1, 'أ', ['2026-12-01', '2026-12-05']), tone: 'mx3' }, leaf(1, 'ب', ['2026-12-06', '2026-12-08'])];
    const saved = (await agent.put(`${base}/plan`).send({ items, toneNames: { c1: 'التصميم', mx3: 'مراجعة' } }).expect(200)).body as PlanDto;
    expect(saved.rows.map((r) => r.tone)).toEqual(['c1', 'mx3', null]);
    expect(saved.toneNames).toEqual({ c1: 'التصميم', mx3: 'مراجعة' });
    const kept = (await agent.put(`${base}/plan`).send({ items }).expect(200)).body as PlanDto;
    expect(kept.toneNames).toEqual({ c1: 'التصميم', mx3: 'مراجعة' });
    await agent.put(`${base}/plan`).send({ items: [{ ...row(0, 'م'), tone: 'red' }] }).expect(400);
    await agent.put(`${base}/plan`).send({ items, toneNames: { c1: 'x'.repeat(25) } }).expect(400);
  });

  it('FR-266: the project start sent with a save is kept on the project; a day off (PLN-20) or a day after the first actual start (PLN-23) is refused (422)', async () => {
    const { agent, base } = await world();
    const items = [row(0, 'م'), leaf(1, 'أ', ['2026-12-01', '2026-12-05'], { actualStart: '2026-12-02' })];
    const bad = async (projectStart: string) => (await agent.put(`${base}/plan`).send({ items, projectStart }).expect(422)).body;
    await bad('2026-12-04');
    await bad('2026-12-03');
    await agent.put(`${base}/plan`).send({ items, projectStart: '2026-11-29' }).expect(200);
    expect((await agent.get(`${base}/plan`).expect(200)).body).toMatchObject({ projectStart: '2026-11-29' });
  });

  it('FR-266: the calendar (working weekdays and holidays) is kept with the plan and durations count only working days; a holiday on a day off or twice is refused; it cannot change while the baseline is locked (PLN-10)', async () => {
    const { agent, base } = await world();
    const first = (await agent.get(`${base}/plan`).expect(200)).body as PlanDto;
    expect(first.calendar).toEqual({ workDays: [0, 1, 2, 3, 4], holidays: [] });
    const items = [row(0, 'م'), leaf(1, 'أ', ['2026-12-01', '2026-12-10'])];
    const withHoliday = (await agent.put(`${base}/plan`).send({ items, calendar: { workDays: [0, 1, 2, 3, 4], holidays: [{ day: '2026-12-02', name: 'إجازة' }] } }).expect(200)).body as PlanDto;
    expect(withHoliday.calendar.holidays).toEqual([{ day: '2026-12-02', name: 'إجازة' }]);
    expect(withHoliday.rows[1]).toMatchObject({ days: 7 });
    const kept = (await agent.put(`${base}/plan`).send({ items }).expect(200)).body as PlanDto;
    expect(kept.calendar.holidays).toHaveLength(1);
    await agent.put(`${base}/plan`).send({ items, calendar: { workDays: [0, 1, 2, 3, 4], holidays: [{ day: '2026-12-04', name: 'جمعة' }] } }).expect(422);
    await agent.put(`${base}/plan`).send({ items, calendar: { workDays: [0, 1, 2, 3, 4], holidays: [{ day: '2026-12-02', name: 'أ' }, { day: '2026-12-02', name: 'ب' }] } }).expect(422);
    await agent.put(`${base}/plan`).send({ items, calendar: { workDays: [], holidays: [] } }).expect(400);
    await agent.post(`${base}/plan/baseline`).send({ action: 'set' }).expect(200);
    await agent.post(`${base}/plan/baseline`).send({ action: 'submit' }).expect(200);
    await agent.put(`${base}/plan`).send({ items: kept.rows.map((r) => ({ id: r.id, level: r.level, name: r.name, start: r.leaf ? r.start : undefined, end: r.leaf ? r.end : undefined })), calendar: { workDays: [0, 1, 2, 3], holidays: [] } }).expect(422);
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
