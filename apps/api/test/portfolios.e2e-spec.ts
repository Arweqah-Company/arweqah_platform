import { CorePermission, type PortfolioDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const KEYS = [CorePermission.PortfoliosView, CorePermission.PortfoliosDetails, CorePermission.PortfoliosStats, CorePermission.PortfoliosDesignate, CorePermission.PortfoliosUndesignate, CorePermission.PortfoliosManagerAdd, CorePermission.PortfoliosManagerRemove, CorePermission.PortfoliosExport];
const grants = (keys: string[] = KEYS) => keys.map((key) => ({ key, scope: ALL }));

describe('Portfolios: org units designated as portfolios, with their managers (FR-263)', () => {
  const t = useTestApp();
  const as = async (keys?: string[]) => t.factories.signIn(await t.factories.user({ grants: grants(keys) }));

  it('designates a unit, lists it with its name and zero numbers, refuses a second designation (409) and an unknown unit (422)', async () => {
    const org = await t.factories.org();
    const agent = await as();
    const made = await agent.post('/api/portfolios').send({ orgNodeId: org.unitA.id }).expect(201);
    expect(made.body).toMatchObject({ orgNodeId: org.unitA.id, nameAr: 'Unit A', stats: { projects: 0, spent: 0, contractValue: 0 } });
    const list = (await agent.get('/api/portfolios').expect(200)).body as PortfolioDto[];
    expect(list.map((p) => p.id)).toContain(made.body.id);
    expect((await agent.post('/api/portfolios').send({ orgNodeId: org.unitA.id }).expect(409)).body.code).toBe('PORTFOLIO_ALREADY_DESIGNATED');
    expect((await agent.post('/api/portfolios').send({ orgNodeId: '00000000-0000-4000-8000-000000000999' }).expect(422)).body.code).toBe('PORTFOLIO_UNIT_UNKNOWN');
    await agent.post('/api/portfolios').send({ orgNodeId: 'x' }).expect(400);
  });

  it('offers only the units that are not portfolios yet, and returns the details of a portfolio with its projects table', async () => {
    const org = await t.factories.org();
    const agent = await as();
    const made = await agent.post('/api/portfolios').send({ orgNodeId: org.unitB.id }).expect(201);
    const choices = (await agent.get('/api/portfolios/unit-choices').expect(200)).body as { id: string }[];
    expect(choices.map((c) => c.id)).not.toContain(org.unitB.id);
    expect(choices.map((c) => c.id)).toContain(org.unitC.id);
    const details = await agent.get(`/api/portfolios/${made.body.id}`).expect(200);
    expect(details.body).toMatchObject({ id: made.body.id, projects: [] });
  });

  it('marks the unit as a portfolio in the organization tree, and clears the mark when the designation ends (FR-263)', async () => {
    const org = await t.factories.org();
    const agent = await as([...KEYS, CorePermission.OrgView, CorePermission.OrgViewFull]);
    type TreeNode = { id: string; portfolioId: string | null };
    const nodeOf = async () => ((await agent.get('/api/org/tree?view=full').expect(200)).body.nodes as TreeNode[]).find((n) => n.id === org.unitA.id);
    expect((await nodeOf())?.portfolioId).toBeNull();
    const made = await agent.post('/api/portfolios').send({ orgNodeId: org.unitA.id }).expect(201);
    expect((await nodeOf())?.portfolioId).toBe(made.body.id);
    await agent.delete(`/api/portfolios/${made.body.id}`).expect(204);
    expect((await nodeOf())?.portfolioId).toBeNull();
  });

  it('ends a designation (204) and then answers 404 for it', async () => {
    const org = await t.factories.org();
    const agent = await as();
    const made = await agent.post('/api/portfolios').send({ orgNodeId: org.unitC.id }).expect(201);
    await agent.delete(`/api/portfolios/${made.body.id}`).expect(204);
    await agent.get(`/api/portfolios/${made.body.id}`).expect(404);
    await agent.delete(`/api/portfolios/${made.body.id}`).expect(404);
  });

  it('adds an extra manager with a role, refuses the same person twice (409) and an unknown person (422), then removes them (404 the second time)', async () => {
    const org = await t.factories.org();
    const agent = await as();
    const person = await t.factories.user();
    const made = await agent.post('/api/portfolios').send({ orgNodeId: org.unitA.id }).expect(201);
    const added = await agent.post(`/api/portfolios/${made.body.id}/managers`).send({ userId: person.id, role: 'operations' }).expect(201);
    expect(added.body.managers).toEqual(expect.arrayContaining([expect.objectContaining({ userId: person.id, role: 'operations', source: 'extra' })]));
    expect((await agent.post(`/api/portfolios/${made.body.id}/managers`).send({ userId: person.id, role: 'manager' }).expect(409)).body.code).toBe('PORTFOLIO_MANAGER_EXISTS');
    expect((await agent.post(`/api/portfolios/${made.body.id}/managers`).send({ userId: '00000000-0000-4000-8000-000000000999', role: 'manager' }).expect(422)).body.code).toBe('PORTFOLIO_PERSON_UNKNOWN');
    await agent.post(`/api/portfolios/${made.body.id}/managers`).send({ userId: person.id, role: 'boss' }).expect(400);
    const removed = await agent.delete(`/api/portfolios/${made.body.id}/managers/${person.id}`).expect(200);
    expect(removed.body.managers.some((m: { userId: string | null }) => m.userId === person.id)).toBe(false);
    await agent.delete(`/api/portfolios/${made.body.id}/managers/${person.id}`).expect(404);
  });

  it('searches the people that can be added', async () => {
    const agent = await as();
    const list = await agent.get('/api/portfolios/people').expect(200);
    expect(Array.isArray(list.body)).toBe(true);
  });

  it('refuses every action without its key (403) and answers 404 for an unknown portfolio', async () => {
    const org = await t.factories.org();
    const admin = await as();
    const made = await admin.post('/api/portfolios').send({ orgNodeId: org.unitA.id }).expect(201);
    await admin.get('/api/portfolios/00000000-0000-4000-8000-000000000999').expect(404);
    const plain = await as([]);
    await plain.get('/api/portfolios').expect(403);
    await plain.post('/api/portfolios').send({ orgNodeId: org.unitB.id }).expect(403);
    const viewer = await as([CorePermission.PortfoliosView]);
    await viewer.get('/api/portfolios').expect(200);
    await viewer.get(`/api/portfolios/${made.body.id}`).expect(403);
    await viewer.get('/api/portfolios/unit-choices').expect(403);
    await viewer.get('/api/portfolios/people').expect(403);
    await viewer.delete(`/api/portfolios/${made.body.id}`).expect(403);
    await viewer.post(`/api/portfolios/${made.body.id}/managers`).send({ userId: made.body.id, role: 'manager' }).expect(403);
    await viewer.delete(`/api/portfolios/${made.body.id}/managers/${made.body.id}`).expect(403);
  });

  it('records an audit entry for designating, adding a manager, removing a manager and ending the designation', async () => {
    const org = await t.factories.org();
    const agent = await as();
    const person = await t.factories.user();
    const made = await agent.post('/api/portfolios').send({ orgNodeId: org.unitA.id }).expect(201);
    await agent.post(`/api/portfolios/${made.body.id}/managers`).send({ userId: person.id, role: 'manager' }).expect(201);
    await agent.delete(`/api/portfolios/${made.body.id}/managers/${person.id}`).expect(200);
    await agent.delete(`/api/portfolios/${made.body.id}`).expect(204);
    await vi.waitFor(async () => {
      const rows: { action: string }[] = await t.db.query(`SELECT action FROM audit_logs WHERE entity_type = 'portfolio' AND entity_id = $1 ORDER BY seq`, [made.body.id]);
      expect(rows.map((r) => r.action)).toEqual(['portfolio.designated', 'portfolio.manager_added', 'portfolio.manager_removed', 'portfolio.undesignated']);
    });
  });
});
