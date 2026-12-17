import { addDays, type OverviewDetailsDto, type OverviewSummaryDto, type ReportDetailDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { CONTRACT } from './helpers/project-contract-fixtures';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';
import { todayInRiyadh } from '../src/common/domain/riyadh-date';

const today = todayInRiyadh();
const PERIOD = { periodFrom: '2026-12-01', periodTo: '2026-12-07' };
const draft = { ...PERIOD, declaredStatus: 'at_risk', summary: 'أنجزنا التحليل', sharedWithOwner: false, sections: { on: [], comments: {}, extra: [] } };

describe('Project overview: summary cards and details cards (FR-284)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع النظرة العامة');
    const { agent, base } = world;
    const plan = { items: [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج متأخر', start: addDays(today, -30), end: addDays(today, -5) }, { level: 1, name: 'مخرج قادم', start: addDays(today, -3), end: addDays(today, 10) }] };
    await agent.put(`${base}/plan`).send(plan).expect(200);
    await agent.put(`${base}/contract`).send(CONTRACT).expect(204);
    await agent.put(`${base}/payments`).send({ payments: [{ name: 'دفعة متأخرة', amount: 40_000, dueOn: addDays(today, -2), deliverableIds: [] }, { name: 'دفعة قادمة', amount: 60_000, dueOn: addDays(today, 7), deliverableIds: [] }] }).expect(204);
    await agent.post(`${base}/records`).send({ type: 'dec', title: 'قرار متأخر', status: 'open', replyBy: addDays(today, -1) }).expect(201);
    await agent.post(`${base}/records`).send({ type: 'dec', title: 'قرار قادم', status: 'open', replyBy: addDays(today, 3) }).expect(201);
    await agent.post(`${base}/requests`).send({ type: 'approval', title: 'اعتماد التصميم', description: 'نرجو', dueAt: new Date(Date.now() + 5 * 86_400_000).toISOString() }).expect(201);
    const summary = async () => (await agent.get(`${base}/overview/summary`).expect(200)).body as OverviewSummaryDto;
    const details = async () => (await agent.get(`${base}/overview/details`).expect(200)).body as OverviewDetailsDto;
    return { ...world, summary, details };
  }

  it('FR-284: gathers what is late today from the plan, the payments and the decisions, the most overdue first', async () => {
    const { summary } = await setup();
    const late = (await summary()).late ?? [];
    expect(late.map((i) => [i.kind, i.title.replace(/^[\d.]+ /, '')])).toEqual([['deliverable', 'مخرج متأخر'], ['payment', 'دفعة متأخرة'], ['decision', 'قرار متأخر']]);
    expect(late.map((i) => i.daysLate)).toEqual([5, 2, 1]);
  });

  it('FR-284: lists every date within 30 days (payments, deliverables, requests, decisions), soonest first', async () => {
    const { summary } = await setup();
    const next = (await summary()).upcoming ?? [];
    expect(next.map((i) => i.kind)).toEqual(['decision', 'request', 'payment', 'deliverable']);
    expect(next.map((i) => i.date)).toEqual([...next.map((i) => i.date)].sort());
  });

  it('FR-284: the latest issued report and the five main documents with how many files each holds', async () => {
    const { agent, base, summary } = await setup();
    expect((await summary()).lastReport).toBeNull();
    const report = (await agent.post(`${base}/reports`).send(PERIOD).expect(201)).body as ReportDetailDto;
    expect((await summary()).lastReport).toBeNull();
    await agent.put(`${base}/reports/${report.id}`).send(draft).expect(200);
    await agent.post(`${base}/reports/${report.id}/issue`).expect(200);
    expect((await summary()).lastReport).toMatchObject({ number: 1, declaredStatus: 'at_risk', periodFrom: '2026-12-01' });
    await agent.post(`${base}/files/documents/1.1`).send({ url: 'https://example.com/contract' }).expect(204);
    const docs = (await summary()).documents ?? [];
    expect(docs.map((d) => d.code)).toEqual(['1.1', '0.1', '0.2', '2.1', '3.1']);
    expect(docs.map((d) => d.files)).toEqual([1, 0, 0, 0, 0]);
  });

  it('FR-284: the details tab: contract line, deliverables, team and the free text that a key-holder edits', async () => {
    const { agent, base, details, manager } = await setup();
    const d = await details();
    expect(d.about).toBeNull();
    expect(d.finance).toMatchObject({ contractNo: 'C-2026-001', contractValue: 100_000, currentValue: 100_000, paymentsCount: 2, ourRole: 'solo' });
    expect(d.deliverables?.map((x) => x.name)).toEqual(['مخرج متأخر', 'مخرج قادم']);
    expect(d.team?.map((m) => m.userId)).toContain(manager.id);
    await agent.put(`${base}/overview/about`).send({ about: '  أهداف المشروع  ' }).expect(204);
    expect((await details()).about).toBe('أهداف المشروع');
    await agent.put(`${base}/overview/about`).send({ about: '' }).expect(204);
    expect((await details()).about).toBeNull();
  });

  it('FR-284: validation: the text is at most 4000 characters and unknown fields are refused', async () => {
    const { agent, base } = await setup();
    await agent.put(`${base}/overview/about`).send({ about: 'ا'.repeat(4001) }).expect(400);
    await agent.put(`${base}/overview/about`).send({ about: 'x', extra: 1 }).expect(400);
    await agent.put(`${base}/overview/about`).send({}).expect(400);
  });

  it('FR-284: a team role without a card key gets the summary without that card, a role without the details key gets 403, and without the edit key cannot write the text', async () => {
    const { agent, base } = await setup();
    const admin = await t.factories.signIn(await t.factories.user({ grants: ['project_roles.view', 'project_roles.create', 'project_roles.set_keys'].map((key) => ({ key, scope: 'all' as const })) }));
    const role = (await admin.post('/api/project-roles').send({ name: 'قارئ المتأخر' }).expect(201)).body as { id: string };
    await admin.put(`/api/project-roles/${role.id}/keys`).send({ keys: ['projects.overview.view', 'projects.overview.view_late', 'projects.plan.view'] }).expect(200);
    const person = await t.factories.user();
    const personAgent = await t.factories.signIn(person);
    await agent.post(`${base}/members`).send({ userId: person.id, roleId: role.id, startsOn: '2026-12-01' }).expect(201);
    const mine = (await personAgent.get(`${base}/overview/summary`).expect(200)).body as OverviewSummaryDto;
    expect(Object.keys(mine)).toEqual(['late']);
    expect(mine.late?.map((i) => i.kind)).toEqual(['deliverable']);
    await personAgent.get(`${base}/overview/details`).expect(403);
    await personAgent.put(`${base}/overview/about`).send({ about: 'ممنوع' }).expect(403);
  });

  it('FR-284: a platform user who is not on the team gets 403; an unknown project is 404', async () => {
    const { base, maker } = await setup();
    await maker.get(`${base}/overview/summary`).expect(403);
    await maker.get(`${base}/overview/details`).expect(403);
    await maker.put(`${base}/overview/about`).send({ about: 'x' }).expect(403);
    await maker.get(`/api/projects/${UNKNOWN}/overview/summary`).expect(404);
    await maker.get(`/api/projects/${UNKNOWN}/overview/details`).expect(404);
    await maker.put(`/api/projects/${UNKNOWN}/overview/about`).send({ about: 'x' }).expect(404);
  });
});
