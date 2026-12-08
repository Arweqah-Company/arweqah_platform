import type { DetailedReportDto, ProjectTeamDto, ReportDetailDto, ReportSettingsDto, ReportsDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { PLAN } from './helpers/project-contract-fixtures';
import { due, PNG, UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const PERIOD = { periodFrom: '2026-12-01', periodTo: '2026-12-07' };
const draft = (over: Record<string, unknown> = {}) => ({ ...PERIOD, declaredStatus: 'on_track', summary: 'أنجزنا التحليل', sharedWithOwner: false, sections: { on: [], comments: {}, extra: [] }, ...over });

describe('Project reports: numbered status reports, draft then issued (FR-276)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع التقارير');
    await world.agent.put(`${world.base}/plan`).send(PLAN).expect(200);
    const base = `${world.base}/reports`;
    const make = async () => (await world.agent.post(base).send(PERIOD).expect(201)).body as ReportDetailDto;
    return { ...world, base, make };
  }

  it('FR-276: makes numbered drafts, lists them newest first with the next number and day', async () => {
    const { agent, base, make } = await setup();
    const first = await make();
    const second = await make();
    expect([first.number, second.number]).toEqual([1, 2]);
    expect(first).toMatchObject({ state: 'draft', summary: '', periodFrom: '2026-12-01' });
    expect(first.figures.deliverables).toBe(1);
    const list = (await agent.get(base).expect(200)).body as ReportsDto;
    expect(list.rows.map((r) => r.number)).toEqual([2, 1]);
    expect(list.next.number).toBe(3);
  });

  it('FR-276: rejects a period that runs backwards, unknown fields and a bad status', async () => {
    const { agent, base, make } = await setup();
    await agent.post(base).send({ periodFrom: '2026-12-08', periodTo: '2026-12-01' }).expect(400);
    await agent.post(base).send({ ...PERIOD, extra: 1 }).expect(400);
    const report = await make();
    await agent.put(`${base}/${report.id}`).send(draft({ declaredStatus: 'fine' })).expect(400);
    await agent.put(`${base}/${report.id}`).send(draft({ periodFrom: '2026-12-09' })).expect(400);
  });

  it('FR-276: saves a draft, issuing needs a summary, an issued report is frozen and cannot be deleted or saved', async () => {
    const { agent, base, make } = await setup();
    const report = await make();
    await agent.post(`${base}/${report.id}/issue`).expect(422);
    const saved = (await agent.put(`${base}/${report.id}`).send(draft({ declaredStatus: 'at_risk' })).expect(200)).body as ReportDetailDto;
    expect(saved).toMatchObject({ declaredStatus: 'at_risk', summary: 'أنجزنا التحليل' });
    const issued = (await agent.post(`${base}/${report.id}/issue`).expect(200)).body as ReportDetailDto;
    expect(issued.state).toBe('issued');
    expect(issued.issuedAt).not.toBeNull();
    await agent.put(`${base}/${report.id}`).send(draft()).expect(422);
    await agent.delete(`${base}/${report.id}`).expect(422);
    await agent.post(`${base}/${report.id}/issue`).expect(422);
  });

  it('FR-276: a draft can be deleted', async () => {
    const { agent, base, make } = await setup();
    const report = await make();
    await agent.delete(`${base}/${report.id}`).expect(204);
    await agent.get(`${base}/${report.id}`).expect(404);
  });

  it('FR-276: an issued report shows the figures it was issued with, even when the plan moves on', async () => {
    const { agent, base, make, project } = await setup();
    const report = await make();
    await agent.put(`${base}/${report.id}`).send(draft()).expect(200);
    const issued = (await agent.post(`${base}/${report.id}/issue`).expect(200)).body as ReportDetailDto;
    await agent.put(`/api/projects/${project.id}/plan`).send({ items: [...PLAN.items, { level: 0, name: 'مرحلة ثانية' }, { level: 1, name: 'مخرج ثان', start: '2026-12-01', end: '2026-12-02' }] }).expect(200);
    const again = (await agent.get(`${base}/${report.id}`).expect(200)).body as ReportDetailDto;
    expect(again.figures).toEqual(issued.figures);
  });

  it('FR-276: a correction is a new draft of the same period, only one at a time, and only of an issued report', async () => {
    const { agent, base, make } = await setup();
    const report = await make();
    await agent.post(`${base}/${report.id}/correct`).expect(422);
    await agent.put(`${base}/${report.id}`).send(draft()).expect(200);
    await agent.post(`${base}/${report.id}/issue`).expect(200);
    const fix = (await agent.post(`${base}/${report.id}/correct`).expect(201)).body as ReportDetailDto;
    expect(fix).toMatchObject({ number: 2, state: 'draft', correctsNumber: 1, periodFrom: PERIOD.periodFrom, summary: 'أنجزنا التحليل' });
    await agent.post(`${base}/${report.id}/correct`).expect(409);
  });

  it('FR-276: sharing is only for an issued report and can be withdrawn; the owner copy has no costs or lessons', async () => {
    const { agent, base, make } = await setup();
    const report = await make();
    await agent.put(`${base}/${report.id}/share`).send({ shared: true }).expect(422);
    await agent.put(`${base}/${report.id}`).send(draft({ sections: { on: ['costs', 'lessons', 'changes', 'payments'], comments: { costs: 'سري', status: 'حالة' }, extra: [] } })).expect(200);
    await agent.post(`${base}/${report.id}/issue`).expect(200);
    const shared = (await agent.put(`${base}/${report.id}/share`).send({ shared: true }).expect(200)).body as ReportDetailDto;
    expect(shared.sharedWithOwner).toBe(true);
    const owner = (await agent.get(`${base}/${report.id}?version=owner`).expect(200)).body as ReportDetailDto;
    expect(owner.sections.on).toEqual(['changes']);
    expect(owner.sections.comments).toEqual({ status: 'حالة' });
    const internal = (await agent.get(`${base}/${report.id}`).expect(200)).body as ReportDetailDto;
    expect(internal.sections.on).toEqual(['costs', 'lessons', 'changes', 'payments']);
    expect(((await agent.put(`${base}/${report.id}/share`).send({ shared: false }).expect(200)).body as ReportDetailDto).sharedWithOwner).toBe(false);
  });

  it('FR-276: the report asks the owner party for what it holds now, and keeps that list once issued', async () => {
    const { agent, base, make } = await setup();
    await agent.post(`${base.replace('/reports', '/requests')}`).send({ type: 'info', title: 'أرسلوا الشعار', description: 'مطلوب', dueAt: due() }).expect(201);
    await agent.post(`${base.replace('/reports', '/requests')}`).send({ type: 'approval', title: 'اعتماد داخلي', description: 'عند الفريق', dueAt: due() }).expect(201);
    const report = await make();
    expect(report.figures.asks?.map((a) => a.title)).toEqual(['أرسلوا الشعار']);
    await agent.put(`${base}/${report.id}`).send(draft()).expect(200);
    const issued = (await agent.post(`${base}/${report.id}/issue`).expect(200)).body as ReportDetailDto;
    await agent.post(`${base.replace('/reports', '/requests')}`).send({ type: 'info', title: 'طلب بعد الإصدار', description: 'x', dueAt: due() }).expect(201);
    const again = (await agent.get(`${base}/${report.id}`).expect(200)).body as ReportDetailDto;
    expect(again.figures.asks).toEqual(issued.figures.asks);
  });

  it('FR-276: the data of an optional section is in the report only when the section is on; the owner copy never has costs or lessons', async () => {
    const { agent, base, make } = await setup();
    const report = await make();
    expect(report.figures.extras).toEqual({});
    await agent.put(`${base}/${report.id}`).send(draft({ sections: { on: ['costs', 'lessons', 'changes', 'payments'], comments: {}, extra: [] } })).expect(200);
    await agent.post(`${base}/${report.id}/issue`).expect(200);
    const internal = (await agent.get(`${base}/${report.id}`).expect(200)).body as ReportDetailDto;
    expect(Object.keys(internal.figures.extras ?? {}).sort()).toEqual(['changes', 'costs', 'lessons', 'payments']);
    await agent.put(`${base}/${report.id}/share`).send({ shared: true }).expect(200);
    const owner = (await agent.get(`${base}/${report.id}?version=owner`).expect(200)).body as ReportDetailDto;
    expect(Object.keys(owner.figures.extras ?? {})).toEqual(['changes']);
  });

  it('FR-276: files uploaded in a draft are checked, kept with the issued report and downloadable; someone else\'s upload and a sixth file are refused', async () => {
    const { agent, base, make } = await setup();
    const report = await make();
    const up = async (name: string) => (await agent.post('/api/files').attach('file', PNG, name).expect(201)).body as { id: string };
    const one = await up('a.png');
    const sections = (files: { fileId: string; name: string }[]) => draft({ sections: { on: ['attachments'], comments: {}, extra: [], files } });
    const saved = (await agent.put(`${base}/${report.id}`).send(sections([{ fileId: one.id, name: 'x' }])).expect(200)).body as ReportDetailDto;
    expect(saved.sections.files).toEqual([{ fileId: one.id, name: 'a.png' }]);
    await agent.put(`${base}/${report.id}`).send(sections([{ fileId: UNKNOWN, name: 'x' }])).expect(404);
    const many = await Promise.all(['b', 'c', 'd', 'e', 'f'].map((n) => up(`${n}.png`)));
    await agent.put(`${base}/${report.id}`).send(sections([one, ...many].map((f) => ({ fileId: f.id, name: 'x' })))).expect(400);
    await agent.get(`${base}/${report.id}/files/${one.id}/content`).expect(200);
    await agent.get(`${base}/${report.id}/files/${UNKNOWN}/content`).expect(404);
    await agent.post(`${base}/${report.id}/issue`).expect(200);
    await agent.put(`${base}/${report.id}`).send(sections([])).expect(422);
    expect(((await agent.get(`${base}/${report.id}`).expect(200)).body as ReportDetailDto).sections.files).toHaveLength(1);
  });

  it('FR-276: downloads the report as a PDF in either copy, and saves an issued report in the project files under «Periodic reports»', async () => {
    const { agent, base, make, project } = await setup();
    const report = await make();
    await agent.put(`${base}/${report.id}`).send(draft()).expect(200);
    const pdf = await agent.get(`${base}/${report.id}/pdf`).buffer(true).parse((res, cb) => { const chunks: Buffer[] = []; res.on('data', (c: Buffer) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); }).expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    await agent.get(`${base}/${report.id}/pdf?version=owner`).expect(200);
    const english = await agent.get(`${base}/${report.id}/pdf?lang=en`).buffer(true).parse((res, cb) => { const chunks: Buffer[] = []; res.on('data', (c: Buffer) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); }).expect(200);
    expect(decodeURIComponent(english.headers['content-disposition'] as string)).toContain('status-report-1.pdf');
    await agent.get(`${base}/${report.id}/pdf?lang=fr`).expect(400);
    await agent.get(`${base}/${report.id}/pdf?version=other`).expect(400);
    await agent.post(`${base}/${report.id}/save-to-files`).expect(422);
    await agent.post(`${base}/${report.id}/issue`).expect(200);
    await agent.post(`${base}/${report.id}/save-to-files?version=owner`).expect(204);
    const files = (await agent.get(`/api/projects/${project.id}/files`).expect(200)).body as { entries: { docCode: string; name: string; kind: string }[] };
    expect(files.entries).toMatchObject([{ docCode: '9.3', kind: 'file', name: expect.stringContaining('تقرير-الحالة-1') }]);
  });

  it('FR-276: a role without a key gets 403 on its action; a person outside the team 403; another project 404', async () => {
    const { agent, maker, project, base, make } = await setup();
    const report = await make();
    const roles = ((await agent.get(`/api/projects/${project.id}/members`).expect(200)).body as ProjectTeamDto).roles;
    const viewer = await t.factories.user({ grants: [] });
    await agent.post(`/api/projects/${project.id}/members`).send({ userId: viewer.id, roleId: roles[5]!.id, startsOn: '2026-12-01' }).expect(201);
    const seen = await t.factories.signIn(viewer);
    await seen.get(base).expect(200);
    await seen.post(base).send(PERIOD).expect(403);
    await seen.put(`${base}/${report.id}`).send(draft()).expect(403);
    await seen.delete(`${base}/${report.id}`).expect(403);
    await seen.post(`${base}/${report.id}/issue`).expect(403);
    await seen.put(`${base}/${report.id}/share`).send({ shared: true }).expect(403);
    await seen.get(`${base}/${report.id}/pdf`).expect(403);
    await seen.post(`${base}/${report.id}/save-to-files`).expect(403);
    await seen.put(`/api/projects/${project.id}/report-settings`).send({ frequency: 'weekly', ownerDetail: 'summary', ownerSections: [], thresholds: { onTrackGap: 5, atRiskGap: 15, onTrackLate: 10, atRiskLate: 25 } }).expect(403);
    await maker.get(base).expect(403);
    await agent.get(`/api/projects/${UNKNOWN}/reports`).expect(404);
    await agent.get(`${base}/${UNKNOWN}`).expect(404);
    const other = await projectWorld(t, 'مشروع آخر');
    await other.agent.get(`${other.base}/reports/${report.id}`).expect(404);
  });
});

describe('Project report settings (FR-276)', () => {
  const t = useTestApp();

  it('FR-276: start at the defaults, save, and refuse thresholds out of order', async () => {
    const { agent, base } = await projectWorld(t, 'إعدادات التقارير');
    const url = `${base}/report-settings`;
    const start = (await agent.get(url).expect(200)).body as ReportSettingsDto;
    expect(start).toMatchObject({ frequency: 'weekly', ownerDetail: 'summary', ownerSections: ['changes', 'upcoming'], thresholds: { onTrackGap: 5, atRiskGap: 15 } });
    const next = { ...start, frequency: 'monthly', ownerDetail: 'detailed', ownerSections: ['payments'], thresholds: { onTrackGap: 3, atRiskGap: 10, onTrackLate: 5, atRiskLate: 20 } };
    expect((await agent.put(url).send(next).expect(200)).body).toMatchObject(next);
    expect((await agent.get(url).expect(200)).body).toMatchObject(next);
    await agent.put(url).send({ ...next, thresholds: { onTrackGap: 20, atRiskGap: 10, onTrackLate: 5, atRiskLate: 20 } }).expect(400);
    await agent.put(url).send({ ...next, frequency: 'daily' }).expect(400);
    await agent.put(url).send({ ...next, ownerSections: ['costs_secret'] }).expect(400);
  });
});

describe('Project detailed reports: live tables (FR-276)', () => {
  const t = useTestApp();

  it('FR-276: the status table lists the deliverables; the risks table lists the risks, highest first', async () => {
    const { agent, base, project } = await projectWorld(t, 'تقارير تفصيلية');
    await agent.put(`/api/projects/${project.id}/plan`).send(PLAN).expect(200);
    const status = (await agent.get(`${base}/report-detail?type=status`).expect(200)).body as DetailedReportDto;
    expect(status.columns).toContain('daysLate');
    expect(status.rows).toHaveLength(1);
    const records = `${base}/records`;
    const risk = (title: string, probability: number) => ({ type: 'risk', title, probability, impact: 2, category: 'schedule', mitigation: 'خطة' });
    await agent.post(records).send(risk('خطر صغير', 1)).expect(201);
    await agent.post(records).send(risk('خطر كبير', 5)).expect(201);
    const risks = (await agent.get(`${base}/report-detail?type=risks`).expect(200)).body as DetailedReportDto;
    expect(risks.rows.map((r) => r.title)).toEqual(['خطر كبير', 'خطر صغير']);
    expect(risks.rows[0]).toMatchObject({ severity: 10, status: 'open', shared: 'no' });
  });

  it('FR-276: the payments and costs tables come with a totals row', async () => {
    const { agent, base } = await projectWorld(t, 'تفصيلي مالي');
    const payments = (await agent.get(`${base}/report-detail?type=payments`).expect(200)).body as DetailedReportDto;
    expect(payments.columns).toEqual(['payment', 'percent', 'amount', 'dueOn', 'step', 'late']);
    expect(payments.totals).toMatchObject({ percent: 0 });
    const costs = (await agent.get(`${base}/report-detail?type=costs`).expect(200)).body as DetailedReportDto;
    expect(costs.totals).toMatchObject({ planned: 0, spent: 0 });
  });

  it('FR-276: refuses an unknown type, a person without the reports key, and another project', async () => {
    const { agent, project, base } = await projectWorld(t, 'تفصيلي أمني');
    await agent.get(`${base}/report-detail?type=secrets`).expect(400);
    await agent.get(`${base}/report-detail`).expect(400);
    const outsider = await t.factories.signIn(await t.factories.user({ grants: [] }));
    await outsider.get(`${base}/report-detail?type=status`).expect(403);
    await agent.get(`/api/projects/${UNKNOWN}/report-detail?type=status`).expect(404);
    expect(project.id).toBeTruthy();
  });
});
