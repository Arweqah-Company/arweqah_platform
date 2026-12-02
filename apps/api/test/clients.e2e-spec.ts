import { CorePermission, type ClientDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const CLIENT_KEYS = [CorePermission.ClientsView, CorePermission.ClientsCreate, CorePermission.ClientsUpdate, CorePermission.ClientsDelete, CorePermission.ClientsExport, CorePermission.ClientsImport];
const grants = (keys: string[] = CLIENT_KEYS) => keys.map((key) => ({ key, scope: ALL }));

describe('Clients: the owner parties of projects (FR-258)', () => {
  const t = useTestApp();
  const as = async (keys?: string[]) => t.factories.signIn(await t.factories.user({ grants: grants(keys) }));

  it('adds, lists, edits and deletes a client; empty e-mail and phone are kept as null (FR-258)', async () => {
    const agent = await as();
    const created = await agent.post('/api/clients').send({ name: 'وزارة النقل', email: '', phone: '' }).expect(201);
    expect(created.body).toMatchObject({ name: 'وزارة النقل', email: null, phone: null, projectsCount: 0, projectNames: [] });
    const updated = await agent.put(`/api/clients/${created.body.id}`).send({ name: 'وزارة النقل والخدمات', email: 'pm@mot.example', phone: '0112345601' }).expect(200);
    expect(updated.body).toMatchObject({ name: 'وزارة النقل والخدمات', email: 'pm@mot.example', phone: '0112345601' });
    const list = (await agent.get('/api/clients').expect(200)).body as ClientDto[];
    expect(list.map((c) => c.name)).toContain('وزارة النقل والخدمات');
    await agent.delete(`/api/clients/${created.body.id}`).expect(204);
    expect(((await agent.get('/api/clients').expect(200)).body as ClientDto[]).map((c) => c.id)).not.toContain(created.body.id);
  });

  it('refuses a duplicate name on add and on edit, ignoring case and spaces (409)', async () => {
    const agent = await as();
    const a = await agent.post('/api/clients').send({ name: 'هيئة التطوع الاختبارية' }).expect(201);
    const dup = await agent.post('/api/clients').send({ name: '  هيئة التطوع الاختبارية ' }).expect(409);
    expect(dup.body.code).toBe('CLIENT_NAME_TAKEN');
    const b = await agent.post('/api/clients').send({ name: 'جهة ثانية للاختبار' }).expect(201);
    await agent.put(`/api/clients/${b.body.id}`).send({ name: 'هيئة التطوع الاختبارية' }).expect(409);
    await agent.put(`/api/clients/${a.body.id}`).send({ name: 'هيئة التطوع الاختبارية', phone: '0100000000' }).expect(200);
  });

  it('validates the input (400): a short name, a bad e-mail, an unknown field', async () => {
    const agent = await as();
    await agent.post('/api/clients').send({ name: 'أ' }).expect(400);
    await agent.post('/api/clients').send({ name: 'عميل صحيح', email: 'not-an-email' }).expect(400);
    await agent.post('/api/clients').send({ name: 'عميل صحيح', extra: 1 }).expect(400);
  });

  it('returns 404 for an unknown client and 403 for every action without its key', async () => {
    const agent = await as();
    await agent.put('/api/clients/00000000-0000-4000-8000-000000000999').send({ name: 'غير موجود' }).expect(404);
    await agent.delete('/api/clients/00000000-0000-4000-8000-000000000999').expect(404);
    const keep = await agent.post('/api/clients').send({ name: 'عميل للمنع' }).expect(201);
    const plain = await as([]);
    await plain.get('/api/clients').expect(403);
    await plain.post('/api/clients').send({ name: 'ممنوع' }).expect(403);
    const viewer = await as([CorePermission.ClientsView]);
    await viewer.get('/api/clients').expect(200);
    await viewer.post('/api/clients').send({ name: 'ممنوع' }).expect(403);
    await viewer.put(`/api/clients/${keep.body.id}`).send({ name: 'ممنوع تعديل' }).expect(403);
    await viewer.delete(`/api/clients/${keep.body.id}`).expect(403);
  });

  it('records an audit entry for add, edit and delete', async () => {
    const agent = await as();
    const c = await agent.post('/api/clients').send({ name: 'عميل للتدقيق' }).expect(201);
    await agent.put(`/api/clients/${c.body.id}`).send({ name: 'عميل للتدقيق 2' }).expect(200);
    await agent.delete(`/api/clients/${c.body.id}`).expect(204);
    await vi.waitFor(async () => {
      const rows: { action: string }[] = await t.db.query(`SELECT action FROM audit_logs WHERE entity_type = 'client' AND entity_id = $1 ORDER BY seq`, [c.body.id]);
      expect(rows.map((r) => r.action)).toEqual(['client.created', 'client.updated', 'client.deleted']);
    });
  });
});
