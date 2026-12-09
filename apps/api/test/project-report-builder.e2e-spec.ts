import type { CustomReportResultDto, ProjectTeamDto, RecordDetailDto, ReportSourceDto, SavedReportDto, SavedReportsDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { PLAN } from './helpers/project-contract-fixtures';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const risk = (title: string, probability: number, impact: number, over: Record<string, unknown> = {}) => ({ type: 'risk', title, probability, impact, category: 'schedule', mitigation: 'x', ...over });
const planReport = (over: Record<string, unknown> = {}) => ({ source: 'plan', columns: ['name', 'progress'], ...over });

describe('Custom report builder: sources, runs and saved reports (FR-278)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع المنشئ');
    await world.agent.put(`${world.base}/plan`).send(PLAN).expect(200);
    const roles = ((await world.agent.get(`${world.base}/members`).expect(200)).body as ProjectTeamDto).roles;
    const join = async (roleIndex: number) => {
      const user = await t.factories.user({ grants: [] });
      await world.agent.post(`${world.base}/members`).send({ userId: user.id, roleId: roles[roleIndex]!.id, startsOn: '2026-12-01' }).expect(201);
      return { user, agent: await t.factories.signIn(user), roleId: roles[roleIndex]!.id };
    };
    const run = async (body: Record<string, unknown>) => (await world.agent.post(`${world.base}/report-builder/run`).send(body).expect(200)).body as CustomReportResultDto;
    return { ...world, roles, join, run, saved: `${world.base}/saved-reports` };
  }

  it('FR-278: offers the seven sources with their fields to a role that holds every page key', async () => {
    const { agent, base } = await setup();
    const sources = (await agent.get(`${base}/report-builder/sources`).expect(200)).body as ReportSourceDto[];
    expect(sources.map((s) => s.source)).toEqual(['plan', 'risks', 'decisions', 'lessons', 'payments', 'costs', 'requests']);
    expect(sources[0]!.fields.map((f) => f.id)).toContain('progress');
  });

  it('FR-278: runs a plan report with filters, grouping and a sort', async () => {
    const { run } = await setup();
    const all = await run(planReport());
    expect(all.columns).toEqual(['name', 'progress']);
    expect(all.rows.length).toBeGreaterThan(0);
    const leaves = await run({ source: 'plan', columns: ['name', 'start'], filters: [{ field: 'leaf', op: 'eq', value: 'yes' }], sort: { field: 'name', dir: 'asc' } });
    expect(leaves.matched).toBeLessThan(all.matched);
    const grouped = await run({ source: 'plan', columns: ['status', 'progress'], groupBy: 'status' });
    expect(grouped.columns).toEqual(['status', '_count', 'progress']);
    expect(grouped.totals).toMatchObject({ _count: all.matched });
  });

  it('FR-278: runs a risk report over the risks of the project, highest first', async () => {
    const { agent, base, run } = await setup();
    await agent.post(`${base}/records`).send(risk('تأخر التوريد', 4, 4)).expect(201);
    await agent.post(`${base}/records`).send(risk('نقص الموارد', 2, 2, { category: 'resources' })).expect(201);
    const out = await run({ source: 'risks', columns: ['title', 'severity', 'grade'], sort: { field: 'severity', dir: 'desc' } });
    expect(out.rows).toEqual([{ title: 'تأخر التوريد', severity: 16, grade: 'high' }, { title: 'نقص الموارد', severity: 4, grade: 'low' }]);
    const high = await run({ source: 'risks', columns: ['title'], filters: [{ field: 'grade', op: 'in', value: ['high'] }] });
    expect(high.rows).toEqual([{ title: 'تأخر التوريد' }]);
    const created = (await agent.post(`${base}/records`).send({ type: 'dec', title: 'قرار', ownerUserId: null }).expect(201)).body as RecordDetailDto;
    expect(created.type).toBe('dec');
    expect((await run({ source: 'decisions', columns: ['title', 'status'] })).rows).toEqual([{ title: 'قرار', status: 'open' }]);
  });

  it('FR-278: every source runs (empty is fine)', async () => {
    const { run } = await setup();
    for (const [source, columns] of [['lessons', ['title']], ['payments', ['payment', 'amount']], ['costs', ['item', 'planned']], ['requests', ['code', 'title']]] as const) {
      expect((await run({ source, columns: [...columns] })).columns).toEqual(columns);
    }
  });

  it('FR-278: a bad body is 400 and a definition that does not fit its source is 422', async () => {
    const { agent, base } = await setup();
    const url = `${base}/report-builder/run`;
    await agent.post(url).send({ source: 'nope', columns: ['a'] }).expect(400);
    await agent.post(url).send(planReport({ columns: [] })).expect(400);
    await agent.post(url).send(planReport({ extra: 1 })).expect(400);
    await agent.post(url).send(planReport({ columns: ['nope'] })).expect(422);
    await agent.post(url).send(planReport({ filters: [{ field: 'progress', op: 'contains', value: 'a' }] })).expect(422);
    await agent.post(url).send(planReport({ groupBy: 'progress' })).expect(422);
    await agent.post(url).send(planReport({ sort: { field: 'start', dir: 'asc' } })).expect(422);
  });

  it('FR-278: a source is offered and run only to a role that holds the key of its page', async () => {
    const { join, base, roles } = await setup();
    const viewer = await join(5);
    await t.db.query('DELETE FROM project_role_keys WHERE role_id = $1 AND permission_key = $2', [roles[5]!.id, 'projects.costs.view']);
    const sources = (await viewer.agent.get(`${base}/report-builder/sources`).expect(200)).body as ReportSourceDto[];
    expect(sources.map((s) => s.source)).not.toContain('costs');
    expect(sources.map((s) => s.source)).toContain('plan');
    await viewer.agent.post(`${base}/report-builder/run`).send({ source: 'costs', columns: ['item'] }).expect(403);
    await viewer.agent.post(`${base}/report-builder/run`).send(planReport()).expect(200);
  });

  it('FR-278: the builder needs its own key; a person outside the team gets 403 and an unknown project 404', async () => {
    const { join, base, roles, maker, saved } = await setup();
    const viewer = await join(5);
    await t.db.query('DELETE FROM project_role_keys WHERE role_id = $1 AND permission_key = $2', [roles[5]!.id, 'projects.reports.builder']);
    await viewer.agent.get(`${base}/report-builder/sources`).expect(403);
    await viewer.agent.post(`${base}/report-builder/run`).send(planReport()).expect(403);
    await viewer.agent.get(saved).expect(403);
    await maker.get(`${base}/report-builder/sources`).expect(403);
    await maker.post(`${base}/report-builder/run`).send(planReport()).expect(403);
    await maker.get(saved).expect(403);
    await maker.post(saved).send({ name: 'x', definition: planReport(), shared: false }).expect(403);
    await maker.get(`/api/projects/${UNKNOWN}/report-builder/sources`).expect(404);
  });

  it('FR-278: saves by name, keeps it private until shared, a duplicate name is 409 and the name is trimmed and case blind', async () => {
    const { agent, saved, join } = await setup();
    const other = await join(0);
    const body = { name: 'التقدم حسب الحالة', definition: planReport({ groupBy: 'status' }), shared: false };
    const made = (await agent.post(saved).send(body).expect(201)).body as SavedReportDto;
    expect(made).toMatchObject({ name: 'التقدم حسب الحالة', mine: true, shared: false, runnable: true });
    await agent.post(saved).send({ ...body, name: '  التقدم حسب الحالة ' }).expect(409);
    expect(((await other.agent.get(saved).expect(200)).body as SavedReportsDto).reports).toEqual([]);
    await other.agent.put(`${saved}/${made.id}`).send(body).expect(404);
    await other.agent.delete(`${saved}/${made.id}`).expect(404);
    const shared = (await agent.put(`${saved}/${made.id}`).send({ ...body, shared: true }).expect(200)).body as SavedReportDto;
    expect(shared.shared).toBe(true);
    const seen = ((await other.agent.get(saved).expect(200)).body as SavedReportsDto).reports;
    expect(seen).toMatchObject([{ id: made.id, mine: false, shared: true, runnable: true }]);
    expect(seen[0]!.createdByName).not.toBe('');
    await other.agent.put(`${saved}/${made.id}`).send(body).expect(403);
    await other.agent.delete(`${saved}/${made.id}`).expect(204);
    expect(((await agent.get(saved).expect(200)).body as SavedReportsDto).reports).toEqual([]);
  });

  it('FR-278: rejects saving a definition that does not fit, a bad body, and a name that is empty', async () => {
    const { agent, saved } = await setup();
    await agent.post(saved).send({ name: 'x', definition: planReport({ columns: ['nope'] }), shared: false }).expect(422);
    await agent.post(saved).send({ name: '  ', definition: planReport(), shared: false }).expect(400);
    await agent.post(saved).send({ name: 'x', definition: planReport(), shared: false, extra: 1 }).expect(400);
  });

  it('FR-278: without the share key a report stays private; without the delete key one cannot delete a colleague\'s shared report', async () => {
    const { agent, saved, join, roles } = await setup();
    await t.db.query('DELETE FROM project_role_keys WHERE role_id = $1 AND permission_key = $2', [roles[3]!.id, 'projects.reports.builder_share']);
    await t.db.query('DELETE FROM project_role_keys WHERE role_id = $1 AND permission_key = $2', [roles[3]!.id, 'projects.reports.builder_delete']);
    const control = await join(3);
    const body = { name: 'تقرير الضبط', definition: planReport(), shared: false };
    await control.agent.post(saved).send({ ...body, shared: true }).expect(403);
    await control.agent.post(saved).send(body).expect(201);
    const theirs = (await agent.post(saved).send({ ...body, name: 'مشترك', shared: true }).expect(201)).body as SavedReportDto;
    await control.agent.delete(`${saved}/${theirs.id}`).expect(403);
  });

  it('FR-278: a member whose role cannot save gets 403; one who cannot read the source of a saved report sees it locked', async () => {
    const { agent, saved, join, roles } = await setup();
    const viewer = await join(5);
    await viewer.agent.post(saved).send({ name: 'x', definition: planReport(), shared: false }).expect(403);
    await agent.post(saved).send({ name: 'تكاليف', definition: { source: 'costs', columns: ['item'] }, shared: true }).expect(201);
    await t.db.query('DELETE FROM project_role_keys WHERE role_id = $1 AND permission_key = $2', [roles[5]!.id, 'projects.costs.view']);
    expect(((await viewer.agent.get(saved).expect(200)).body as SavedReportsDto).reports).toMatchObject([{ name: 'تكاليف', runnable: false }]);
  });

  const PRINT = { title: 'تقرير مخصص', lang: 'ar', headers: ['الاسم', 'الإنجاز'], rows: [['تحليل', '40%'], ['تصميم', '0%']], totals: null };

  it('FR-278: a table of the screen is printed as a PDF and filed under «Periodic reports»', async () => {
    const { agent, base } = await setup();
    const pdf = await agent.post(`${base}/report-print/pdf`).send(PRINT).buffer(true).parse((res, cb) => { const chunks: Buffer[] = []; res.on('data', (c: Buffer) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); }).expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    await agent.post(`${base}/report-print/pdf`).send({ ...PRINT, lang: 'en', totals: ['Total', '40%'] }).expect(200);
    await agent.post(`${base}/report-print/save-to-files`).send(PRINT).expect(204);
    const files = (await agent.get(`${base}/files`).expect(200)).body as { entries: { docCode: string; name: string }[] };
    expect(files.entries).toMatchObject([{ docCode: '9.3', name: expect.stringContaining('تقرير مخصص') }]);
  });

  it('FR-278: printing refuses a body that is too wide, empty or has extra fields, and a role without the keys gets 403', async () => {
    const { agent, base, join } = await setup();
    await agent.post(`${base}/report-print/pdf`).send({ ...PRINT, headers: Array.from({ length: 31 }, () => 'x') }).expect(400);
    await agent.post(`${base}/report-print/pdf`).send({ ...PRINT, title: ' ' }).expect(400);
    await agent.post(`${base}/report-print/pdf`).send({ ...PRINT, extra: 1 }).expect(400);
    await agent.post(`${base}/report-print/save-to-files`).send({ ...PRINT, lang: 'fr' }).expect(400);
    const viewer = await join(5);
    await viewer.agent.post(`${base}/report-print/pdf`).send(PRINT).expect(403);
    await viewer.agent.post(`${base}/report-print/save-to-files`).send(PRINT).expect(403);
    await agent.post(`/api/projects/${UNKNOWN}/report-print/pdf`).send(PRINT).expect(404);
  });
});
