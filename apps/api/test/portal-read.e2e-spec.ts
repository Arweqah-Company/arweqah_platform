import type { PortalChatsDto, PortalReportsDto, ReportDetailDto, PortalRisksDto, PortalTargetsDto, PlanDto, PortalFilesDto, PortalPaymentsDto, PortalPlanDto, PortalRequestDto, PortalRequestRowDto, PortalSummaryDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { CONTRACT, PLAN, change } from './helpers/project-contract-fixtures';
import { portalWorld } from './helpers/portal-world';
import { due, PNG, UNKNOWN } from './helpers/project-request-fixtures';
import { useTestApp } from './setup/test-app';

const req = (over: Record<string, unknown> = {}) => ({ type: 'approval', title: 'اعتماد التصميم', description: 'نرجو الاعتماد', dueAt: due(), ...over });

describe('The owner party portal: what it reads (FR-272)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await portalWorld(t, 'مشروع القراءة');
    const plan = (await world.agent.put(`${world.base}/plan`).send(PLAN).expect(200)).body as PlanDto;
    await world.agent.put(`${world.base}/contract`).send(CONTRACT).expect(204);
    await world.agent.put(`${world.base}/payments`).send({ payments: [{ name: 'الدفعة الأولى', amount: 40_000, dueOn: '2099-01-10', deliverableIds: [] }] }).expect(204);
    const cookie = await world.signIn();
    const summary = async () => (await world.get('summary', cookie).expect(200)).body as PortalSummaryDto;
    return { ...world, plan, cookie, summary };
  }

  it('FR-272: nothing is shared by default: no tabs, and every section answers 404 as if it were not there', async () => {
    const { get, cookie, summary } = await setup();
    expect(await summary()).toMatchObject({ tabs: [], waiting: [], upcoming: [], progress: null, allowRequests: false, project: { name: 'مشروع القراءة' } });
    for (const path of ['plan', 'payments', 'files']) await get(path, cookie).expect(404);
    expect((await get('requests', cookie).expect(200)).body).toEqual([]);
  });

  it('FR-272: a shared plan shows rows with only what the owner party may see', async () => {
    const { get, cookie, share, summary } = await setup();
    await share(['plan']);
    const plan = (await get('plan', cookie).expect(200)).body as PortalPlanDto;
    expect(plan.rows.length).toBeGreaterThan(0);
    expect(Object.keys(plan.rows[0]!).sort()).toEqual(['end', 'id', 'leaf', 'level', 'milestone', 'name', 'progress', 'start', 'status', 'wbs']);
    expect((await summary()).tabs).toEqual(['plan']);
    expect((await summary()).progress).toBe(0);
    await get('payments', cookie).expect(404);
  });

  it('FR-272: a shared payments section shows the schedule, the contract value and the sent change requests but never a draft or an internal field', async () => {
    const { get, cookie, share, agent, base } = await setup();
    await share(['payments']);
    await agent.post(`${base}/changes`).send(change({ title: 'مسودة داخلية' })).expect(201);
    const sent = (await agent.post(`${base}/changes`).send(change({ title: 'تمديد المدة', send: true })).expect(201)).body.id as string;
    const page = (await get('payments', cookie).expect(200)).body as PortalPaymentsDto;
    expect(page).toMatchObject({ contractValue: 100_000, currentValue: 100_000, payments: [{ name: 'الدفعة الأولى', percent: 40, amount: 40_000, status: 'pending' }] });
    expect(page.changes.map((c) => [c.id, c.title, c.status])).toEqual([[sent, 'تمديد المدة', 'sent']]);
    expect(Object.keys(page.changes[0]!)).not.toContain('assessment');
    expect(Object.keys(page.payments[0]!)).not.toContain('billing');
  });

  it('FR-272: only the requests the team shared are listed and opened; the rest are 404, as are other projects\' requests and the team-only history lines', async () => {
    const { get, cookie, agent, base, summary } = await setup();
    const shown = (await agent.post(`${base}/requests`).send(req()).expect(201)).body.id as string;
    const hidden = (await agent.post(`${base}/requests`).send(req({ title: 'داخلي', sharedWithOwner: false })).expect(201)).body.id as string;
    await agent.put(`${base}/requests/${shown}/due`).send({ dueAt: due(), reason: 'سبب داخلي' }).expect(204);
    const rows = (await get('requests', cookie).expect(200)).body as PortalRequestRowDto[];
    expect(rows.map((r) => [r.id, r.holder])).toEqual([[shown, 'team']]);
    const one = (await get(`requests/${shown}`, cookie).expect(200)).body as PortalRequestDto;
    expect(one.actions.map((a) => a.action)).toEqual(['created']);
    expect(JSON.stringify(one)).not.toContain('سبب داخلي');
    await get(`requests/${hidden}`, cookie).expect(404);
    await get(`requests/${UNKNOWN}`, cookie).expect(404);
    expect((await summary()).tabs).toEqual(['requests']);
  });

  it('FR-272: the requests waiting for the owner party show on the summary', async () => {
    const { agent, base, summary } = await setup();
    await agent.post(`${base}/requests`).send(req({ type: 'info', title: 'نحتاج معلومة' })).expect(201);
    expect((await summary()).waiting.map((r) => r.title)).toEqual(['نحتاج معلومة']);
  });

  it('FR-272: shared files are listed and downloaded; links come as links; a section that is not shared is 404', async () => {
    const { get, cookie, share, agent, base, door, portal } = await setup();
    await share(['files']);
    const code = (await agent.get(`${base}/files`).expect(200)).body.documents[0].code as string;
    const file = (await agent.post('/api/files').attach('file', PNG, 'charter.png').expect(201)).body as { id: string };
    await agent.post(`${base}/files/documents/${code}`).send({ fileId: file.id }).expect(204);
    await agent.post(`${base}/files/documents/${code}`).send({ url: 'https://example.com/minutes' }).expect(204);
    const list = (await get('files', cookie).expect(200)).body as PortalFilesDto;
    expect(list.entries.map((e) => [e.kind, e.name])).toEqual([['file', 'charter.png'], ['link', 'https://example.com/minutes']]);
    expect(Object.keys(list.entries[0]!)).not.toContain('addedByNameAr');
    const download = await door.get(`${portal}/files/${list.entries[0]!.id}/content`).set('Cookie', cookie).expect(200);
    expect(download.headers['content-type']).toContain('image/png');
    await get(`files/${list.entries[1]!.id}/content`, cookie).expect(422);
    await share([]);
    await get(`files/${list.entries[0]!.id}/content`, cookie).expect(404);
  });

  it('FR-273: a shared risks section lists only the open risks the team switched «shows to the owner party» on, with no mitigation or team owner', async () => {
    const { get, cookie, share, agent, base, summary } = await setup();
    const risk = (over: Record<string, unknown>) => ({ type: 'risk', title: 'تأخر وصول المحكّمين', probability: 3, impact: 3, category: 'schedule', mitigation: 'خطة داخلية', sharedWithOwner: true, ...over });
    await agent.post(`${base}/records`).send(risk({})).expect(201);
    await agent.post(`${base}/records`).send(risk({ title: 'خطر داخلي', sharedWithOwner: false })).expect(201);
    const closed = (await agent.post(`${base}/records`).send(risk({ title: 'خطر مغلق' })).expect(201)).body.id as string;
    await agent.post(`${base}/records/${closed}/close`).send({ outcome: 'عولج' }).expect(200);
    await get('risks', cookie).expect(404);
    await share(['risks']);
    const page = (await get('risks', cookie).expect(200)).body as PortalRisksDto;
    expect(page.rows.map((r) => [r.title, r.severity, r.grade, r.category])).toEqual([['تأخر وصول المحكّمين', 9, 'medium', 'schedule']]);
    expect(JSON.stringify(page)).not.toContain('خطة داخلية');
    expect((await summary()).tabs).toEqual(['risks']);
  });

  it('FR-274: a shared targets section shows only the targets switched on, with the figures only, never the owner, the note or the works', async () => {
    const { get, cookie, share, agent, base } = await setup();
    await agent.post(`${base}/targets`).send({ name: 'اعتماد 24 مخرجًا', kind: 'main', indicator: 'مخرجات معتمدة', unit: 'مخرج', targetValue: 24, note: 'ملاحظة داخلية', sharedWithOwner: true }).expect(201);
    await agent.post(`${base}/targets`).send({ name: 'مستهدف داخلي', kind: 'support', indicator: 'مؤشر', unit: 'ورشة', targetValue: 5 }).expect(201);
    await get('targets', cookie).expect(404);
    await share(['targets']);
    const page = (await get('targets', cookie).expect(200)).body as PortalTargetsDto;
    expect(page.rows).toMatchObject([{ name: 'اعتماد 24 مخرجًا', kind: 'main', unit: 'مخرج', targetValue: 24, achieved: 0, percent: 0 }]);
    expect(Object.keys(page.rows[0]!).sort()).toEqual(['achieved', 'id', 'indicator', 'kind', 'name', 'percent', 'targetValue', 'unit']);
  });

  it('FR-276: shared reports show only issued, shared ones as the owner copy: no costs, lessons, gap, internal risks or drafts', async () => {
    const { get, cookie, share, agent, base, summary } = await setup();
    const risk = (title: string, sharedWithOwner: boolean) => agent.post(`${base}/records`).send({ type: 'risk', title, probability: 4, impact: 4, category: 'schedule', mitigation: 'خطة داخلية', sharedWithOwner }).expect(201);
    await risk('خطر مشترك', true);
    await risk('خطر داخلي', false);
    const make = async (shared: boolean, issue: boolean) => {
      const made = (await agent.post(`${base}/reports`).send({ periodFrom: '2026-12-01', periodTo: '2026-12-07' }).expect(201)).body as ReportDetailDto;
      await agent.put(`${base}/reports/${made.id}`).send({ periodFrom: '2026-12-01', periodTo: '2026-12-07', declaredStatus: 'on_track', summary: 'أنجزنا التحليل', sharedWithOwner: false, sections: { on: ['costs', 'lessons', 'changes'], comments: { costs: 'سري', status: 'حالة' }, extra: [] } }).expect(200);
      if (issue) await agent.post(`${base}/reports/${made.id}/issue`).expect(200);
      if (shared) await agent.put(`${base}/reports/${made.id}/share`).send({ shared: true }).expect(200);
      return made;
    };
    await make(true, true);
    await make(false, true);
    await make(false, false);
    await get('reports', cookie).expect(404);
    await share(['reports']);
    expect((await summary()).tabs).toEqual(['reports']);
    const page = (await get('reports', cookie).expect(200)).body as PortalReportsDto;
    expect(page.rows).toHaveLength(1);
    const row = page.rows[0]!;
    expect(row.sections.on).toEqual(['changes']);
    expect(row.sections.comments).toEqual({ status: 'حالة' });
    expect(row.figures.gap).toBe(0);
    expect(row.figures.risks.map((r) => r.title)).toEqual(['خطر مشترك']);
    expect(JSON.stringify(page)).not.toContain('سري');
    expect(JSON.stringify(page)).not.toContain('خطر داخلي');
    expect(JSON.stringify(page)).not.toContain('خطة داخلية');
  });

  it('FR-277: shared chat shows only the messages marked visible to the client: no files, no internal thread titles, mentions as names, replies only to visible ones', async () => {
    const { get, cookie, share, agent, base, summary } = await setup();
    const send = async (ref: string, body: string, over: Record<string, unknown> = {}) => (await agent.post(`${base}/chat/${ref}/messages`).send({ body, ...over }).expect(201)).body.id as string;
    const hidden = await send('project', 'رسالة داخلية سرية');
    await send('project', 'تحديث للعميل', { sharedWithOwner: true });
    await send('project', 'رد على الداخلية', { sharedWithOwner: true, parentId: hidden });
    const lesson = (await agent.post(`${base}/records`).send({ type: 'lesson', title: 'درس داخلي سري', category: 'procurement', phase: 'execution', whatHappened: 'تأخر', recommendation: 'ابدأ مبكرًا' }).expect(201)).body.id as string;
    await send(lesson, 'عن الدرس', { sharedWithOwner: true });
    await get('chats', cookie).expect(404);
    await share(['chats']);
    expect((await summary()).tabs).toEqual(['chats']);
    const page = (await get('chats', cookie).expect(200)).body as PortalChatsDto;
    expect(page.rows.map((r) => [r.thread.kind, r.body, r.parentId])).toEqual([['project', 'تحديث للعميل', null], ['project', 'رد على الداخلية', null], ['record', 'عن الدرس', null]]);
    expect(page.rows[2]!.thread.title).toBeNull();
    expect(Object.keys(page.rows[0]!).sort()).toEqual(['author', 'body', 'createdAt', 'id', 'mine', 'parentId', 'side', 'thread']);
    expect(JSON.stringify(page)).not.toContain('سرية');
    expect(JSON.stringify(page)).not.toContain('درس داخلي');
  });

  it('FR-272: leak matrix: every read route refuses a call with no session, with an employee session, and with another project\'s link', async () => {
    const world = await setup();
    const other = await portalWorld(t, 'مشروع آخر');
    const otherCookie = await other.signIn();
    const paths = ['summary', 'plan', 'payments', 'files', 'risks', 'targets', 'reports', 'chats', 'requests', `requests/${UNKNOWN}`, `files/${UNKNOWN}/content`, `requests/${UNKNOWN}/files/${UNKNOWN}/content`];
    for (const path of paths) {
      await world.door.get(`${world.portal}/${path}`).expect(401);
      await world.agent.get(`${world.portal}/${path}`).expect(401);
      await world.door.get(`${world.portal}/${path}`).set('Cookie', otherCookie).expect(401);
    }
    const mine = (await world.agent.post(`${world.base}/requests`).send(req()).expect(201)).body.id as string;
    await world.get(`requests/${mine}`, otherCookie).expect(401);
    expect((await other.get('requests', otherCookie).expect(200)).body).toEqual([]);
    await other.get(`requests/${mine}`, otherCookie).expect(404);
  });

  it('FR-272: validates the ids in the path, and withdrawing the access ends the reading at once', async () => {
    const { get, cookie, agent, base, person } = await setup();
    await get('requests/not-an-id', cookie).expect(400);
    await get('files/not-an-id/content', cookie).expect(400);
    await agent.delete(`${base}/stakeholders/${person.id}/access`).expect(200);
    await get('summary', cookie).expect(401);
  });
});
