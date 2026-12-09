import { CorePermission } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { ProjectRequestRemindersService } from '../src/modules/projects/application/services/project-request-reminders.service';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const DAY = 86_400_000;
const at = (days: number, from: number) => new Date(from + days * DAY).toISOString();

describe('Project requests: the due-date notices (FR-269)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع التذكيرات', [CorePermission.ProjectsRequestsView]);
    const now = Date.now();
    const base = `${world.base}/requests`;
    const make = async (days: number, over: Record<string, unknown> = {}) => (await world.agent.post(base).send({ type: 'info', title: `طلب ${days}`, dueAt: at(days, now), ...over }).expect(201)).body.id as string;
    const notices = async () => ((await world.agent.get('/api/notifications').expect(200)).body.items as { link: string; titleEn: string }[]).filter((n) => n.link === `/projects/${world.project.id}/requests`);
    const run = (when: number = now) => t.app.get(ProjectRequestRemindersService).run(new Date(when));
    return { ...world, base, make, notices, run, now };
  }

  it('FR-269: tells the maker the day before, on the day and when it is overdue, once each', async () => {
    const { make, notices, run, now } = await setup();
    await make(1);
    expect(await run(now)).toBe(1);
    expect((await notices()).map((n) => n.titleEn)).toEqual(['A request is due tomorrow']);
    expect(await run(now)).toBe(0);
    expect(await run(now + DAY)).toBe(1);
    expect(await run(now + 3 * DAY)).toBe(1);
    expect((await notices()).map((n) => n.titleEn).sort()).toEqual(['A request is due today', 'A request is due tomorrow', 'A request is overdue']);
    expect(await run(now + 4 * DAY)).toBe(0);
  });

  it('FR-269: leaves alone a request that is far off, done, cancelled or deleted', async () => {
    const { agent, base, make, run, now } = await setup();
    await make(10);
    const done = await make(1, { type: 'approval' });
    await agent.post(`${base}/${done}/advance`).expect(204);
    await agent.post(`${base}/${done}/respond`).send({ via: 'phone', decision: 'accept' }).expect(204);
    const cancelled = await make(1);
    await agent.post(`${base}/${cancelled}/cancel`).send({}).expect(204);
    const deleted = await make(1);
    await agent.delete(`${base}/${deleted}`).expect(204);
    expect(await run(now)).toBe(0);
  });

  it('FR-269: an overdue request tells the project manager (once, even when he is also the maker), and a new due date makes the notices come again', async () => {
    const { agent, base, make, notices, run, now } = await setup();
    const id = await make(-2);
    expect(await run(now)).toBe(1);
    expect((await notices()).map((n) => n.titleEn)).toEqual(['A request is overdue']);
    expect(await run(now)).toBe(0);
    await agent.put(`${base}/${id}/due`).send({ dueAt: at(1, now), reason: 'تأجيل' }).expect(204);
    expect(await run(now)).toBe(1);
    expect((await notices()).map((n) => n.titleEn).sort()).toEqual(['A request is due tomorrow', 'A request is overdue']);
  });

  it('FR-269: when the maker is someone else, the day-before notice goes to the maker and the person in charge only, the overdue one to the manager as well', async () => {
    const { agent, project, notices, run, now } = await setup();
    const maker = await t.factories.user();
    await t.db.query(`INSERT INTO project_requests (project_id, seq, type, origin, priority, title, description, due_at, step, created_by) VALUES ($1, 1, 'info', 'team', 'medium', 'طلب زميل', '', $2, 0, $3)`, [project.id, at(1, now), maker.id]);
    await run(now);
    expect(await notices()).toHaveLength(0);
    await run(now + 3 * DAY);
    expect((await notices()).map((n) => n.titleEn)).toEqual(['A request is overdue']);
    const theirs = await t.factories.signIn(maker);
    expect(((await theirs.get('/api/notifications').expect(200)).body.items as { titleEn: string }[]).map((n) => n.titleEn).sort()).toEqual(['A request is due tomorrow', 'A request is overdue']);
    expect(agent).toBeTruthy();
  });
});
