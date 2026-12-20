import { CorePermission, type ClientDto, type PortfolioDto, type ProjectDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const KEYS = [CorePermission.ProjectsView, CorePermission.ProjectsCreate, CorePermission.ProjectsUpdate, CorePermission.ProjectsDelete, CorePermission.ProjectsExport, CorePermission.ClientsView, CorePermission.ClientsCreate, CorePermission.ClientsDelete, CorePermission.PortfoliosView, CorePermission.PortfoliosStats, CorePermission.PortfoliosDetails, CorePermission.PortfoliosDesignate, CorePermission.PortfoliosUndesignate];
const grants = (keys: string[] = KEYS) => keys.map((key) => ({ key, scope: ALL }));

describe('Projects: the list and the form of phase 1 (FR-264)', () => {
  const t = useTestApp();
  const as = async (keys?: string[]) => t.factories.signIn(await t.factories.user({ grants: grants(keys) }));

  it('adds a project with only a name, then with every field, and lists them with the names of client, portfolio and manager', async () => {
    const org = await t.factories.org();
    const agent = await as();
    const client = (await agent.post('/api/clients').send({ name: 'وزارة النقل' }).expect(201)).body as ClientDto;
    const portfolio = (await agent.post('/api/portfolios').send({ orgNodeId: org.unitA.id }).expect(201)).body as PortfolioDto;
    const manager = await t.factories.user();
    const bare = await agent.post('/api/projects').send({ name: 'مشروع بسيط' }).expect(201);
    expect(bare.body).toMatchObject({ name: 'مشروع بسيط', client: null, portfolio: null, manager: null, stage: 0, progress: 0, health: 'on_track' });
    const full = await agent.post('/api/projects').send({ name: 'مشروع كامل', zohoCode: 'Z-1', clientId: client.id, portfolioId: portfolio.id, managerUserId: manager.id, startDate: '2026-11-24', endDate: '2027-11-23' }).expect(201);
    expect(full.body).toMatchObject({ zohoCode: 'Z-1', client: { id: client.id, name: 'وزارة النقل' }, portfolio: { id: portfolio.id }, startDate: '2026-11-24' });
    expect(full.body.manager.userId).toBe(manager.id);
    const list = (await agent.get('/api/projects').expect(200)).body as ProjectDto[];
    expect(list.map((p) => p.name)).toEqual(expect.arrayContaining(['مشروع بسيط', 'مشروع كامل']));
  });

  it('filters in the API by portfolio, client, manager, stage, start dates and status, and searches by name, code and client', async () => {
    const org = await t.factories.org();
    const agent = await as();
    const client = (await agent.post('/api/clients').send({ name: 'هيئة الاتصالات' }).expect(201)).body as ClientDto;
    const portfolio = (await agent.post('/api/portfolios').send({ orgNodeId: org.unitB.id }).expect(201)).body as PortfolioDto;
    await agent.post('/api/projects').send({ name: 'أأ', zohoCode: 'A-1', clientId: client.id, portfolioId: portfolio.id, startDate: '2026-01-10' }).expect(201);
    await agent.post('/api/projects').send({ name: 'ب مختلف', startDate: '2026-06-10' }).expect(201);
    const names = async (qs: string) => ((await agent.get(`/api/projects?${qs}`).expect(200)).body as ProjectDto[]).map((p) => p.name);
    expect(await names(`portfolioId=${portfolio.id}`)).toEqual(['أأ']);
    expect(await names(`clientId=${client.id}`)).toEqual(['أأ']);
    expect(await names('startFrom=2026-05-01')).toEqual(['ب مختلف']);
    expect(await names('startTo=2026-02-01')).toEqual(['أأ']);
    expect(((await agent.get('/api/projects/options').expect(200)).body as { managers: unknown[] }).managers).toEqual([]);
    expect(await names('stage=3')).toEqual([]);
    expect(await names('health=off_track')).toEqual([]);
    expect(await names(`q=${encodeURIComponent('هيئة')}`)).toEqual(['أأ']);
    expect(await names('q=A-1')).toEqual(['أأ']);
    await agent.get('/api/projects?stage=9').expect(400);
  });

  it('edits and deletes a project; refuses a repeated code (409), an unknown client, portfolio or manager (422), an end before the start (400)', async () => {
    const agent = await as();
    const made = await agent.post('/api/projects').send({ name: 'للتعديل', zohoCode: 'Z-9' }).expect(201);
    expect((await agent.post('/api/projects').send({ name: 'مكرر', zohoCode: 'Z-9' }).expect(409)).body.code).toBe('PROJECT_CODE_TAKEN');
    const unknown = '00000000-0000-4000-8000-000000000999';
    expect((await agent.post('/api/projects').send({ name: 'عميل', clientId: unknown }).expect(422)).body.code).toBe('PROJECT_CLIENT_UNKNOWN');
    expect((await agent.post('/api/projects').send({ name: 'محفظة', portfolioId: unknown }).expect(422)).body.code).toBe('PROJECT_PORTFOLIO_UNKNOWN');
    expect((await agent.post('/api/projects').send({ name: 'مدير', managerUserId: unknown }).expect(422)).body.code).toBe('PROJECT_MANAGER_UNKNOWN');
    await agent.post('/api/projects').send({ name: 'تواريخ', startDate: '2026-05-01', endDate: '2026-04-01' }).expect(400);
    await agent.post('/api/projects').send({ name: 'ب' }).expect(400);
    await agent.post('/api/projects').send({ name: 'مشروع', extra: 1 }).expect(400);
    const edited = await agent.put(`/api/projects/${made.body.id}`).send({ name: 'بعد التعديل', zohoCode: 'Z-9' }).expect(200);
    expect(edited.body.name).toBe('بعد التعديل');
    await agent.delete(`/api/projects/${made.body.id}`).expect(204);
    await agent.put(`/api/projects/${made.body.id}`).send({ name: 'بعد الحذف' }).expect(404);
    await agent.delete(`/api/projects/${made.body.id}`).expect(404);
  });

  it('answers the clients page (a client with projects cannot be deleted) and the portfolios page (project counts and rows)', async () => {
    const org = await t.factories.org();
    const agent = await as();
    const client = (await agent.post('/api/clients').send({ name: 'عميل بمشروع' }).expect(201)).body as ClientDto;
    const portfolio = (await agent.post('/api/portfolios').send({ orgNodeId: org.unitC.id }).expect(201)).body as PortfolioDto;
    const project = await agent.post('/api/projects').send({ name: 'مشروع مرتبط', clientId: client.id, portfolioId: portfolio.id }).expect(201);
    const clients = (await agent.get('/api/clients').expect(200)).body as ClientDto[];
    expect(clients.find((c) => c.id === client.id)).toMatchObject({ projectsCount: 1, projectNames: ['مشروع مرتبط'] });
    expect((await agent.delete(`/api/clients/${client.id}`).expect(422)).body.code).toBe('CLIENT_IN_USE');
    const listed = (await agent.get('/api/portfolios').expect(200)).body as PortfolioDto[];
    expect(listed.find((p) => p.id === portfolio.id)?.stats).toMatchObject({ projects: 1, running: 1, onTrack: 1 });
    const details = await agent.get(`/api/portfolios/${portfolio.id}`).expect(200);
    expect(details.body.projects).toEqual([expect.objectContaining({ id: project.body.id, name: 'مشروع مرتبط', health: 'on_track' })]);
    await agent.delete(`/api/portfolios/${portfolio.id}`).expect(422);
    await agent.delete(`/api/projects/${project.body.id}`).expect(204);
    await agent.delete(`/api/clients/${client.id}`).expect(204);
  });

  it('FR-289: the people list is 30 by default, `limit` raises it for the import template, and a bad limit is refused', async () => {
    const viewer = await as([CorePermission.ProjectsView]);
    const few = await viewer.get('/api/projects/people').expect(200);
    const many = await viewer.get('/api/projects/people?limit=5000').expect(200);
    expect(few.body.length).toBeLessThanOrEqual(30);
    expect(many.body.length).toBeGreaterThanOrEqual(few.body.length);
    await viewer.get('/api/projects/people?limit=1').expect(200).expect((r) => expect(r.body).toHaveLength(1));
    await viewer.get('/api/projects/people?limit=0').expect(400);
    await viewer.get('/api/projects/people?limit=5001').expect(400);
  });

  it('refuses every action without its key (403)', async () => {
    const admin = await as();
    const made = await admin.post('/api/projects').send({ name: 'للمنع' }).expect(201);
    const plain = await as([]);
    await plain.get('/api/projects').expect(403);
    await plain.get('/api/projects/options').expect(403);
    await plain.get('/api/projects/people').expect(403);
    await plain.post('/api/projects').send({ name: 'ممنوع' }).expect(403);
    const viewer = await as([CorePermission.ProjectsView]);
    await viewer.get('/api/projects').expect(200);
    await viewer.get('/api/projects/options').expect(200);
    await viewer.post('/api/projects').send({ name: 'ممنوع' }).expect(403);
    await viewer.put(`/api/projects/${made.body.id}`).send({ name: 'ممنوع تعديل' }).expect(403);
    await viewer.delete(`/api/projects/${made.body.id}`).expect(403);
  });

  it('records an audit entry for add, edit and delete', async () => {
    const agent = await as();
    const made = await agent.post('/api/projects').send({ name: 'للتدقيق' }).expect(201);
    await agent.put(`/api/projects/${made.body.id}`).send({ name: 'للتدقيق 2' }).expect(200);
    await agent.delete(`/api/projects/${made.body.id}`).expect(204);
    await vi.waitFor(async () => {
      const rows: { action: string }[] = await t.db.query(`SELECT action FROM audit_logs WHERE entity_type = 'project' AND entity_id = $1 ORDER BY seq`, [made.body.id]);
      expect(rows.map((r) => r.action)).toEqual(['project.created', 'project.updated', 'project.deleted']);
    });
  });
  it('adds a project with its contract, shows it in the list, keeps it when an edit omits it, and refuses to change its value without a reason (FR-264, FR-275)', async () => {
    const agent = await as();
    const contract = { contractNo: 'MOT-2026-001', signedOn: '2026-11-01', value: 1500000, vatPercent: 15, party: 'وزارة النقل', ourRole: 'lead_partner' };
    const made = await agent.post('/api/projects').send({ name: 'مشروع بعقد', contract }).expect(201);
    expect(made.body.contract).toEqual(contract);
    const plain = await agent.post('/api/projects').send({ name: 'مشروع بلا عقد' }).expect(201);
    expect(plain.body.contract).toBeNull();
    const list = (await agent.get('/api/projects').expect(200)).body as ProjectDto[];
    expect(list.find((p) => p.id === made.body.id)?.contract?.contractNo).toBe('MOT-2026-001');
    const kept = await agent.put(`/api/projects/${made.body.id}`).send({ name: 'مشروع بعقد' }).expect(200);
    expect(kept.body.contract).toEqual(contract);
    const edited = await agent.put(`/api/projects/${made.body.id}`).send({ name: 'مشروع بعقد', contract: { ...contract, party: 'جهة أخرى', vatPercent: 5 } }).expect(200);
    expect(edited.body.contract).toMatchObject({ party: 'جهة أخرى', vatPercent: 5, value: 1500000 });
    expect((await agent.put(`/api/projects/${made.body.id}`).send({ name: 'مشروع بعقد', contract: { ...contract, value: 2000000 } }).expect(422)).body.code).toBe('PROJECT_VALUE_REASON_REQUIRED');
    const late = await agent.put(`/api/projects/${plain.body.id}`).send({ name: 'مشروع بلا عقد', contract }).expect(200);
    expect(late.body.contract?.value).toBe(1500000);
  });

  it('refuses a contract with a number but no value, a negative value, or an unknown role (400)', async () => {
    const agent = await as();
    await agent.post('/api/projects').send({ name: 'عقد ناقص', contract: { contractNo: 'X-1' } }).expect(400);
    await agent.post('/api/projects').send({ name: 'عقد سالب', contract: { contractNo: 'X-2', value: -1 } }).expect(400);
    await agent.post('/api/projects').send({ name: 'عقد دور', contract: { contractNo: 'X-3', value: 10, ourRole: 'boss' } }).expect(400);
  });
});
