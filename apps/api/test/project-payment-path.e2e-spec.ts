import { ALL_PROJECT_KEYS, CorePermission, type PaymentPathDto, PlanDto, PrintDocumentDto, ProjectPaymentsPageDto, ProjectRoleDto, ProjectTeamDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { CONTRACT, PLAN } from './helpers/project-contract-fixtures';
import { PNG, UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const ROLE_KEYS = [CorePermission.ProjectRolesView, CorePermission.ProjectRolesCreate, CorePermission.ProjectRolesSetKeys].map((key) => ({ key, scope: 'all' as const }));
/** The same plan with the same rows kept (their ids) and the sheet at 100 %. */
const finished = (plan: PlanDto) => ({ items: plan.rows.map((r) => ({ id: r.id, level: r.level, name: r.name, start: r.start, end: r.end, progress: r.leaf ? 100 : 0 })) });

describe('Project payment billing path (FR-271)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع المسار');
    const plan = (await world.agent.put(`${world.base}/plan`).send(PLAN).expect(200)).body as PlanDto;
    await world.agent.put(`${world.base}/contract`).send(CONTRACT).expect(204);
    // The seeded roles hold only some of the step keys (each step belongs to its own role): the manager gets a role with every key.
    const admin = await t.factories.signIn(await t.factories.user({ grants: ROLE_KEYS }));
    const role = (await admin.post('/api/project-roles').send({ name: 'كل المفاتيح' }).expect(201)).body as ProjectRoleDto;
    await admin.put(`/api/project-roles/${role.id}/keys`).send({ keys: ALL_PROJECT_KEYS }).expect(200);
    const team = (await world.agent.get(`${world.base}/members`).expect(200)).body as ProjectTeamDto;
    const mine = team.members.find((m) => m.userId === world.manager.id)!;
    await world.agent.put(`${world.base}/members/${mine.id}`).send({ roleId: role.id, startsOn: mine.startsOn }).expect(200);
    const deliverable = plan.rows.find((r) => r.level === 1)!.id;
    await world.agent.put(`${world.base}/payments`).send({ payments: [{ name: 'الأولى', amount: 40_000, dueOn: '2099-01-10', deliverableIds: [deliverable] }, { name: 'الثانية', amount: 60_000, dueOn: '2099-03-10', deliverableIds: [] }] }).expect(204);
    const page = async () => (await world.agent.get(`${world.base}/payments`).expect(200)).body as ProjectPaymentsPageDto;
    const first = (await page()).payments[0]!.id;
    const second = (await page()).payments[1]!.id;
    const url = (id = first) => `${world.base}/payments/${id}`;
    const path = async (id = first) => (await world.agent.get(`${url(id)}/path`).expect(200)).body as PaymentPathDto;
    const step = (id: string, body: object = {}, pay = first) => world.agent.post(`${url(pay)}/steps/${id}`).send(body);
    const file = async () => ((await world.agent.post('/api/files').attach('file', PNG, 'doc.png').expect(201)).body as { id: string }).id;
    const done = async () => world.agent.put(`${world.base}/plan`).send(finished(plan)).expect(200);
    return { ...world, first, second, page, url, path, step, file, done };
  }

  it('FR-271: a payment starts at the deliverables stage and moves on when its deliverables reach 100 %', async () => {
    const { page, path, step, done } = await setup();
    expect((await page()).payments[0]?.billing).toMatchObject({ current: 'deliv', position: 1, next: null, deliverables: { done: 0, total: 1 } });
    await step('d1').expect(422);
    await done();
    expect((await page()).payments[0]?.billing).toMatchObject({ current: 'draft', position: 2, next: { id: 'd1', canDo: true } });
    expect((await path()).stages.map((s) => [s.id, s.status])).toEqual([['deliv', 'done'], ['draft', 'current'], ['inv', 'later'], ['cert', 'later'], ['col', 'later']]);
  });

  it('FR-271: walks every stage in order, asks for a change to the draft, and ends collected', async () => {
    const { agent, base, page, path, step, file, done } = await setup();
    await done();
    for (const id of ['d1', 'd2', 'd3']) await step(id).expect(204);
    await step('d5').expect(422);
    await agent.post(`${base}/payments/${(await page()).payments[0]!.id}/draft-revision`).send({ reason: 'غيّر البند الثاني' }).expect(204);
    let now = await path();
    expect(now.revisions).toEqual([expect.objectContaining({ reason: 'غيّر البند الثاني' })]);
    expect(now.stages[1]?.steps.map((s) => s.status)).toEqual(['done', 'done', 'next', 'later', 'later']);
    for (const id of ['d3', 'd4']) await step(id).expect(204);
    await step('d5', { fileId: await file() }).expect(204);
    for (const id of ['i1', 'i2', 'i3']) await step(id).expect(204);
    await step('i4', { fileId: await file() }).expect(204);
    await step('c1', { fileId: await file() }).expect(204);
    await step('t1', { skip: true }).expect(204);
    expect((await page()).payments[0]?.billing).toMatchObject({ current: 'col', next: { id: 't2' } });
    await step('t2').expect(204);
    now = await path();
    expect(now.current).toBe('done');
    expect(now.stages.find((s) => s.id === 'draft')?.steps[4]).toMatchObject({ status: 'done', fileName: 'doc.png', doneBy: expect.objectContaining({ nameAr: expect.any(String) }) });
    expect(await page()).toMatchObject({ collected: 40_000, payments: [expect.objectContaining({ late: false }), expect.anything()] });
  });

  it('FR-271: refuses a step out of order, a file on a plain step, no file on an attaching step, a skip of a required step, and a change to the draft too early', async () => {
    const { agent, base, first, step, file, done } = await setup();
    await done();
    await step('d2').expect(422);
    await step('d1', { fileId: await file() }).expect(422);
    await step('d1', { skip: true }).expect(422);
    await step('d1').expect(204);
    await step('d1').expect(422);
    await step('zz').expect(400);
    await step('d1', { extra: 1 }).expect(400);
    await agent.post(`${base}/payments/${first}/draft-revision`).send({ reason: 'x' }).expect(422);
    await agent.post(`${base}/payments/${first}/draft-revision`).send({ reason: '' }).expect(400);
  });

  it('FR-271: taking a step back takes the ones after it, a step moved by hand stays, moving to a stage marks before and clears after', async () => {
    const { agent, first, url, path, step, done } = await setup();
    await done();
    await step('d1').expect(204);
    await step('d2').expect(204);
    await agent.delete(`${url()}/steps/d1`).expect(204);
    expect((await path()).stages[1]?.steps.every((s) => s.status !== 'done')).toBe(true);
    await agent.delete(`${url()}/steps/d1`).expect(404);
    await agent.put(`${url()}/stage`).send({ stage: 'cert' }).expect(204);
    let now = await path();
    expect(now.current).toBe('cert');
    expect(now.stages[1]?.steps.every((s) => s.manual && s.status === 'done')).toBe(true);
    await agent.delete(`${url()}/steps/d1`).expect(422);
    await agent.put(`${url()}/stage`).send({ stage: 'draft' }).expect(204);
    now = await path();
    expect(now.current).toBe('draft');
    expect(now.stages[2]?.steps.every((s) => s.status !== 'done')).toBe(true);
    await agent.put(`${url()}/stage`).send({ stage: 'done' }).expect(204);
    expect((await path()).current).toBe('done');
    await agent.put(`${url(first)}/stage`).send({ stage: 'nope' }).expect(400);
  });

  it('FR-271: a payment whose path has started cannot be deleted, an untouched one can', async () => {
    const { agent, base, first, second, page, step, done } = await setup();
    await done();
    await step('d1').expect(204);
    const keep = (await page()).payments;
    await agent.put(`${base}/payments`).send({ payments: [{ id: second, name: 'الثانية', amount: 60_000, dueOn: null, deliverableIds: [] }] }).expect(422);
    await agent.put(`${base}/payments`).send({ payments: [{ id: first, name: 'الأولى', amount: 40_000, dueOn: null, deliverableIds: [keep[0]!.deliverables[0]!.id] }] }).expect(204);
    expect((await page()).payments.map((p) => p.id)).toEqual([first]);
  });

  it('FR-271: prints the draft and the invoice with the number, the deliverables and the figures with tax', async () => {
    const { agent, url } = await setup();
    const draft = (await agent.get(`${url()}/print/draft`).expect(200)).body as PrintDocumentDto;
    expect(draft).toMatchObject({ kind: 'draft', paymentName: 'الأولى', beforeTax: 40_000, vatPercent: 15, vat: 6_000, total: 46_000, deliverables: [{ code: '1.1', name: 'مخرج أول' }] });
    expect(draft.number).toMatch(/^DR-.+-1$/);
    expect(((await agent.get(`${url()}/print/invoice`).expect(200)).body as PrintDocumentDto).number).toMatch(/^INV-.+-1$/);
    await agent.get(`${url()}/print/other`).expect(400);
  });

  it('FR-271: a team role without the step keys reads the path but cannot act, a non-member gets 403, and an unknown or foreign payment 404', async () => {
    const { agent, maker, base, project, first, url, step } = await setup();
    const person = await t.factories.user();
    const personAgent = await t.factories.signIn(person);
    const roles = ((await agent.get(`${base}/members`).expect(200)).body as ProjectTeamDto).roles;
    await agent.post(`${base}/members`).send({ userId: person.id, roleId: roles[1]!.id, startsOn: '2026-12-01' }).expect(201);
    await personAgent.get(`${url()}/path`).expect(200);
    await personAgent.post(`${url()}/steps/d1`).send({}).expect(403);
    await personAgent.delete(`${url()}/steps/d1`).expect(403);
    await personAgent.put(`${url()}/stage`).send({ stage: 'done' }).expect(403);
    await personAgent.post(`${url()}/draft-revision`).send({ reason: 'x' }).expect(403);
    await personAgent.get(`${url()}/print/draft`).expect(403);
    await maker.get(`${url()}/path`).expect(403);
    await maker.post(`${url()}/steps/d1`).send({}).expect(403);
    await agent.get(`${base}/payments/${UNKNOWN}/path`).expect(404);
    await agent.get(`/api/projects/${UNKNOWN}/payments/${first}/path`).expect(404);
    const other = await projectWorld(t, 'مشروع آخر');
    await other.agent.get(`/api/projects/${other.project.id}/payments/${first}/path`).expect(404);
    await step('d1').expect(422);
    expect(project.id).toBeTruthy();
  });
});
